import 'server-only';

import type { Prisma } from '@/generated/prisma/client';
import { createHash } from 'node:crypto';
import { buildDiagramDayRangeWhere, diagramDayKey, toDiagramDay } from '../../lib/diagram-dates';
import { operationDayKey } from '../../lib/massive-diagrams';
import { formatEmployeeLabel } from '../../load/lib/employee-label';
import type { ClearParams } from '../schemas';
import { CLEAR_MAX_ROWS } from './clear-limits';

/** Sirve tanto el cliente completo como el de una transacción. */
type ClearReader = Pick<Prisma.TransactionClient, 'employees_diagram' | 'dailyreportemployeerelations'>;

/**
 * Motivo por el que una limpieza no sigue y que la pantalla tiene que mostrar. Las acciones lo devuelven en vez de
 * lanzarlo: en producción Next reemplaza el mensaje de cualquier error lanzado por uno genérico.
 */
export class ClearRejection extends Error {
  constructor(
    readonly reason: 'too_many' | 'changed',
    message: string
  ) {
    super(message);
  }
}

/**
 * Días cargados que alcanza una limpieza, con el parte diario que los usa (si lo hay). La revisión y el borrado
 * llaman a esta misma función: lo que se muestra es lo que se borra.
 */
export async function findDiagramsToClear(client: ClearReader, params: ClearParams, companyId: string) {
  const dayWheres = params.ranges.map((range) =>
    buildDiagramDayRangeWhere(toDiagramDay(range.from), toDiagramDay(range.to))
  );

  const rows = await client.employees_diagram.findMany({
    where: {
      employees: { company_id: companyId, ...(params.employeeIds ? {} : { is_active: true }) },
      ...(params.employeeIds ? { employee_id: { in: params.employeeIds } } : {}),
      ...(params.diagramTypeIds ? { diagram_type: { in: params.diagramTypeIds } } : {}),
      OR: dayWheres,
    },
    select: {
      id: true,
      employee_id: true,
      diagram_type: true,
      day: true,
      month: true,
      year: true,
      comments: true,
      employees: { select: { file: true, lastname: true, firstname: true } },
      diagram_type_employees_diagram_diagram_typeTodiagram_type: {
        select: { name: true, color: true, short_description: true },
      },
    },
    orderBy: [
      { employees: { lastname: 'asc' } },
      { employees: { firstname: 'asc' } },
      { employee_id: 'asc' },
      { year: 'asc' },
      { month: 'asc' },
      { day: 'asc' },
    ],
    take: CLEAR_MAX_ROWS + 1,
  });
  if (rows.length > CLEAR_MAX_ROWS) {
    throw new ClearRejection(
      'too_many',
      `La selección supera los ${CLEAR_MAX_ROWS.toLocaleString('es-AR')} días cargados. Elegí menos fechas o empleados.`
    );
  }
  if (rows.length === 0) return [];

  // `dailyreport.date` es `@db.Date`: se compara con medianoche UTC del día, sin pasar por la zona del servidor.
  const relations = await client.dailyreportemployeerelations.findMany({
    where: {
      employee_id: { in: [...new Set(rows.map((row) => row.employee_id))] },
      dailyreportrows: {
        dailyreport: {
          OR: params.ranges.map((range) => ({
            date: { gte: new Date(`${range.from}T00:00:00.000Z`), lte: new Date(`${range.to}T00:00:00.000Z`) },
          })),
        },
      },
    },
    select: {
      employee_id: true,
      dailyreportrows: { select: { dailyreport: { select: { id: true, date: true } } } },
    },
  });
  const reportByDay = new Map<string, string>();
  for (const relation of relations) {
    const report = relation.dailyreportrows?.dailyreport;
    if (relation.employee_id && report?.date) {
      reportByDay.set(operationDayKey(relation.employee_id, report.date), report.id);
    }
  }

  return rows.map((row) => {
    const type = row.diagram_type_employees_diagram_diagram_typeTodiagram_type;
    const date = diagramDayKey({ year: Number(row.year), month: Number(row.month), day: Number(row.day) });
    return {
      id: row.id,
      employeeId: row.employee_id,
      employeeLabel: formatEmployeeLabel(row.employees),
      date,
      comments: row.comments?.trim() || null,
      type: {
        id: row.diagram_type,
        name: type.name ?? type.short_description,
        color: type.color,
        shortDescription: type.short_description,
      },
      /** Parte diario en el que el empleado figura ese día: el día no se borra, igual que no se pisa al cargar. */
      dailyReportId: reportByDay.get(operationDayKey(row.employee_id, date)) ?? null,
    };
  });
}

export type ClearableDay = Awaited<ReturnType<typeof findDiagramsToClear>>[number];

/**
 * Huella de lo que se va a borrar. Viaja con la revisión y se vuelve a calcular al confirmar: si alguien cargó,
 * cambió o usó un día en el medio, la huella no coincide y no se borra nada.
 */
export function fingerprintDays(days: readonly ClearableDay[]): string {
  const hash = createHash('sha256');
  for (const line of days.map((day) => `${day.id}|${day.type.id}|${day.comments ?? ''}`).sort())
    hash.update(`${line}\n`);
  return hash.digest('hex');
}
