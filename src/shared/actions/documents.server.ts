'use server';

import { arToday, normalizePeriod } from '@/features/Documentacion/shared/compliance/dates';
import { isCurrentDocumentRow } from '@/features/Documentacion/shared/lib/document-currency';
import { Logger } from '@/lib/logger';
import { prisma } from '@/shared/lib/prisma';
import { assertCompanyAccess } from '@/shared/lib/tenant';

const logger = new Logger('shared/documents');

export type DocumentTableName = 'documents_equipment' | 'documents_employees';

/** Fila por recurso que ya tiene el documento: qué estado/vencimiento tiene y si hoy cuenta como vigente. */
export interface RenewableDocumentRow {
  applies: string;
  state: string | null;
  validity: Date | null;
  period: string | null;
  isCurrent: boolean;
}

/**
 * Recursos que YA tienen el documento de un tipo (una fila por recurso, la más reciente), con su
 * estado y si el documento cuenta como vigente. Lo usa el modo "Renovar" del modal multirrecurso
 * para preseleccionarlos y para avisar cuántos tienen un documento vigente.
 */
export const getRenewableDocumentsByType = async (
  selectedValue: string,
  company_id: string,
  tableName: DocumentTableName = 'documents_employees',
  period?: string
): Promise<RenewableDocumentRow[]> => {
  if (!company_id) return [];
  await assertCompanyAccess(company_id);
  try {
    const docType = await prisma.document_types.findUnique({
      where: { id: selectedValue },
      select: { explired: true, is_it_montlhy: true },
    });
    // Un mensual tiene una fila por período: sin período elegido no hay nada concreto que renovar.
    const targetPeriod = docType?.is_it_montlhy ? normalizePeriod(period) : null;
    if (docType?.is_it_montlhy && !targetPeriod) return [];
    const where = { id_document_types: selectedValue, archived_at: null };
    const select = { applies: true, state: true, validity: true, period: true } as const;
    const rows =
      tableName === 'documents_employees'
        ? await prisma.documents_employees.findMany({
            where: { ...where, employees: { company_id } },
            select,
            orderBy: { created_at: 'desc' },
          })
        : await prisma.documents_equipment.findMany({
            where: { ...where, vehicles: { company_id } },
            select,
            orderBy: { created_at: 'desc' },
          });
    const today = arToday();
    const hasExpiry = docType?.explired === true;
    // Un solo registro por recurso: el más reciente (la renovación reutiliza la fila existente).
    const byResource = new Map<string, RenewableDocumentRow>();
    for (const row of rows) {
      if (!row.applies) continue;
      if (targetPeriod && normalizePeriod(row.period) !== targetPeriod) continue;
      if (byResource.has(row.applies)) continue;
      byResource.set(row.applies, {
        applies: row.applies,
        state: row.state,
        validity: row.validity,
        period: row.period,
        isCurrent: isCurrentDocumentRow(row, hasExpiry, today),
      });
    }
    return [...byResource.values()];
  } catch (error) {
    logger.error('Error al obtener documentos renovables por tipo', { data: { error, tableName } });
    return [];
  }
};

/**
 * `applies` de los documentos ya presentados (con archivo) de un tipo,
 * para deshabilitar en el combobox los recursos que ya lo tienen.
 */
export const getAllDocumentsByIdDocumentTypeCientSide = async (
  selectedValue: string,
  company_id: string,
  tableName: DocumentTableName = 'documents_employees'
): Promise<{ applies: string | null }[]> => {
  if (!company_id) return [];
  await assertCompanyAccess(company_id);
  try {
    const where = { id_document_types: selectedValue, document_path: { not: null } };
    if (tableName === 'documents_employees') {
      return await prisma.documents_employees.findMany({
        where: { ...where, employees: { company_id } },
        select: { applies: true },
      });
    }
    return await prisma.documents_equipment.findMany({
      where: { ...where, vehicles: { company_id } },
      select: { applies: true },
    });
  } catch (error) {
    logger.error('Error al obtener documentos por tipo de documento', { data: { error, tableName } });
    return [];
  }
};
