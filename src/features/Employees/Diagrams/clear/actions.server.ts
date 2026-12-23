'use server';

import { Logger } from '@/lib/logger';
import { withActor } from '@/shared/lib/actor';
import { prisma } from '@/shared/lib/prisma';
import { withCompany } from '@/shared/lib/prisma-tenant';
import { getSessionUserId } from '@/shared/lib/session';
import { getActiveCompanyId } from '@/shared/lib/tenant';
import { assertDiagramAccess, assertDiagramAction } from '../lib/diagram-access';
import { DELETED_LOG_STATE } from '../lib/diagram-log';
import { findRangesIssue } from '../lib/massive-ranges';
import { CLEAR_MAX_LOOSE_DAYS, CLEAR_MAX_TOTAL_DAYS } from './lib/clear-limits';
import { ClearRejection, findDiagramsToClear, fingerprintDays } from './lib/clear-query.server';
import { clearParamsSchema, type ClearParams } from './schemas';

const logger = new Logger('features/Employees/Diagrams/clear');

/** Con miles de filas el borrado y su historial pueden superar los 5 s del default de Prisma. */
const CLEAR_TX_OPTIONS = { timeout: 60_000, maxWait: 5_000 } as const;

const CHANGED_MESSAGE =
  'Alguien cambió estos días mientras los revisabas. No se borró nada: la lista ya está actualizada.';

function parseClearParams(raw: ClearParams): ClearParams {
  const parsed = clearParamsSchema.safeParse(raw);
  if (!parsed.success) throw new Error('La selección de la limpieza no es válida');
  const issue = findRangesIssue(parsed.data.ranges, {
    maxRanges: CLEAR_MAX_LOOSE_DAYS,
    maxTotalDays: CLEAR_MAX_TOTAL_DAYS,
  });
  if (issue) throw new Error(issue.message);
  return parsed.data;
}

/** Tipos de novedad (también los inactivos: pueden tener días cargados) y diagramas de trabajo para el selector. */
export async function getDiagramClearCatalog() {
  await assertDiagramAccess('clear_diagrams');
  const companyId = await getActiveCompanyId();

  try {
    const [diagramTypes, workDiagrams] = await Promise.all([
      prisma.diagram_type.findMany({
        where: withCompany({}, companyId),
        select: { id: true, name: true, color: true, short_description: true, is_active: true },
        orderBy: [{ is_active: 'desc' }, { name: 'asc' }],
      }),
      prisma.work_diagram.findMany({
        where: withCompany({ is_active: true }, companyId),
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
    ]);
    return { diagramTypes, workDiagrams };
  } catch (error) {
    logger.error('Error al obtener los catálogos de la limpieza', { data: { error } });
    throw error;
  }
}

/** Qué se va a borrar y qué queda bloqueado por un parte diario. No escribe nada. */
export async function getDiagramClearPreview(rawParams: ClearParams) {
  await assertDiagramAccess('clear_diagrams');
  const params = parseClearParams(rawParams);
  const companyId = await getActiveCompanyId();

  try {
    const days = await findDiagramsToClear(prisma, params, companyId);
    const deletable = days.filter((day) => !day.dailyReportId);

    const employees = new Map<string, { id: string; label: string; days: ClearPreviewDay[] }>();
    const types = new Map<string, { id: string; name: string; color: string; count: number }>();
    for (const day of days) {
      const employee = employees.get(day.employeeId) ?? { id: day.employeeId, label: day.employeeLabel, days: [] };
      employee.days.push({
        date: day.date,
        typeId: day.type.id,
        comments: day.comments,
        dailyReportId: day.dailyReportId,
      });
      employees.set(day.employeeId, employee);

      const type = types.get(day.type.id) ?? {
        id: day.type.id,
        name: day.type.name,
        color: day.type.color,
        count: 0,
      };
      if (!day.dailyReportId) type.count += 1;
      types.set(day.type.id, type);
    }

    return {
      ok: true as const,
      employees: [...employees.values()],
      /** `count` = días de ese tipo que se borran (sin los bloqueados). */
      types: [...types.values()].sort((a, b) => b.count - a.count),
      deletable: deletable.length,
      deletableEmployees: new Set(deletable.map((day) => day.employeeId)).size,
      locked: days.length - deletable.length,
      fingerprint: fingerprintDays(deletable),
    };
  } catch (error) {
    if (error instanceof ClearRejection) return { ok: false as const, message: error.message };
    logger.error('Error al revisar la limpieza de diagramas', { data: { error } });
    throw error;
  }
}

interface ClearPreviewDay {
  /** `YYYY-MM-DD` */
  date: string;
  typeId: string;
  comments: string | null;
  dailyReportId: string | null;
}

/**
 * Borra los días revisados y deja cada uno en el historial del empleado (`diagrams_logs`) con quién lo hizo. Vuelve a
 * buscar los días dentro de la transacción: si la huella no es la de la revisión, no se borra nada.
 */
export async function deleteDiagramsInBulk(rawParams: ClearParams, fingerprint: string) {
  await assertDiagramAction('delete', 'clear_diagrams');
  const params = parseClearParams(rawParams);
  const [companyId, actor] = await Promise.all([getActiveCompanyId(), getSessionUserId()]);
  if (!actor) throw new Error('Sesión requerida');

  try {
    return await withActor(
      actor,
      async (tx) => {
        const days = (await findDiagramsToClear(tx, params, companyId)).filter((day) => !day.dailyReportId);
        if (days.length === 0 || fingerprintDays(days) !== fingerprint) {
          throw new ClearRejection('changed', CHANGED_MESSAGE);
        }

        const deleted = await tx.employees_diagram.deleteMany({
          where: { id: { in: days.map((day) => day.id) }, employees: { company_id: companyId } },
        });
        if (deleted.count !== days.length) {
          throw new ClearRejection('changed', CHANGED_MESSAGE);
        }

        // `modified_by` lo completa la base con el actor de la transacción, igual que en las altas y los cambios.
        await tx.diagrams_logs.createMany({
          data: days.map((day) => ({
            employee_id: day.employeeId,
            diagram_id: day.type.id,
            prev_date: new Date(`${day.date}T00:00:00.000Z`),
            description: day.type.shortDescription,
            state: DELETED_LOG_STATE,
            prev_state: day.type.name,
          })),
        });

        return {
          ok: true as const,
          deleted: deleted.count,
          employees: new Set(days.map((day) => day.employeeId)).size,
        };
      },
      prisma,
      CLEAR_TX_OPTIONS
    );
  } catch (error) {
    // El rechazo se lanza dentro de la transacción para que no quede nada a medias.
    if (error instanceof ClearRejection) return { ok: false as const, reason: error.reason, message: error.message };
    logger.error('Error al limpiar diagramas', { data: { error } });
    throw error;
  }
}
