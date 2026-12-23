import 'server-only';

import { Prisma } from '@/generated/prisma/client';
import type { CustomerReview, DocumentControl } from '../document-control';
import type { ComplianceApplies } from '../types';

type ControlDb = Pick<Prisma.TransactionClient, '$queryRaw'>;

export interface DocumentControlSettings {
  enabled: boolean;
  /** Las decisiones anteriores a este momento no cuentan (al encender se eligió dejar todo pendiente). */
  countsFrom: Date | null;
}

/** Tabla y columnas de los documentos de cada tipo de recurso. Son constantes: se pueden interpolar en el SQL. */
export const REVIEW_TABLES = {
  Persona: {
    documents: Prisma.raw('documents_employees'),
    resources: Prisma.raw('employees'),
    reviewColumn: Prisma.raw('employee_document_id'),
    pivot: Prisma.raw('contractor_employee'),
    pivotResource: Prisma.raw('employee_id'),
  },
  Equipos: {
    documents: Prisma.raw('documents_equipment'),
    resources: Prisma.raw('vehicles'),
    reviewColumn: Prisma.raw('equipment_document_id'),
    pivot: Prisma.raw('contractor_equipment'),
    pivotResource: Prisma.raw('equipment_id'),
  },
} as const satisfies Record<ComplianceApplies, unknown>;

/**
 * Interruptor de la empresa. El módulo se comprueba acá y no solo con la RLS: los jobs entran con el rol de sistema, que
 * no pasa por la compuerta de módulos.
 */
export async function readDocumentControlSettings(db: ControlDb, companyId: string): Promise<DocumentControlSettings> {
  const [row] = await db.$queryRaw<Array<{ enabled: boolean; counts_from: Date | null }>>`
    SELECT s.enabled, s.counts_from
    FROM document_control_settings s
    WHERE s.company_id = ${companyId}::uuid
      AND 'control_documental' = ANY (public.app_enabled_modules(s.company_id))`;
  return { enabled: row?.enabled === true, countsFrom: row?.counts_from ?? null };
}

/** Afectaciones y decisiones vigentes de los recursos pedidos; `null` si la empresa no usa el control documental. */
export async function loadDocumentControl(
  db: ControlDb,
  companyId: string,
  kind: ComplianceApplies,
  resourceIds?: readonly string[]
): Promise<DocumentControl | null> {
  const settings = await readDocumentControlSettings(db, companyId);
  if (!settings.enabled) return null;

  const t = REVIEW_TABLES[kind];
  const onlyResources = (column: Prisma.Sql) =>
    resourceIds ? Prisma.sql`AND ${column} = ANY(${[...resourceIds]}::uuid[])` : Prisma.empty;
  // La decisión vale para la carga que se miró: si el archivo se renovó o reemplazó, `created_at` cambió.
  const since = settings.countsFrom
    ? Prisma.sql`AND COALESCE(r.resolved_at, r.presented_at) >= ${settings.countsFrom}`
    : Prisma.empty;

  const [links, rows, previousApprovals] = await Promise.all([
    db.$queryRaw<Array<{ resource_id: string; customer_id: string }>>`
      SELECT p.${t.pivotResource}::text AS resource_id, p.contractor_id::text AS customer_id
      FROM ${t.pivot} p
      JOIN customers c ON c.id = p.contractor_id AND c.is_active AND c.company_id = ${companyId}::uuid
      WHERE p.${t.pivotResource} IS NOT NULL ${onlyResources(Prisma.sql`p.${t.pivotResource}`)}`,
    db.$queryRaw<
      Array<{
        document_id: string;
        customer_id: string;
        customer_name: string;
        state: CustomerReview['state'];
        reason: string | null;
        presented_to: string | null;
        at: Date | null;
        origin: string;
        by_name: string | null;
      }>
    >`
      SELECT d.id::text AS document_id, r.customer_id::text AS customer_id, c.name AS customer_name, r.state, r.reason,
             r.presented_to, COALESCE(r.resolved_at, r.presented_at) AS at, r.origin, p.fullname AS by_name
      FROM document_customer_reviews r
      JOIN ${t.documents} d ON d.id = r.${t.reviewColumn} AND d.created_at = r.document_uploaded_at
      JOIN customers c ON c.id = r.customer_id
      LEFT JOIN profile p ON p.id = COALESCE(r.resolved_by, r.presented_by)
      WHERE r.company_id = ${companyId}::uuid ${onlyResources(Prisma.sql`d.applies`)} ${since}`,
    db.$queryRaw<Array<{ document_id: string; customer_id: string }>>`
      SELECT DISTINCT d.id::text AS document_id, r.customer_id::text AS customer_id
      FROM document_customer_reviews r
      JOIN ${t.documents} d ON d.id = r.${t.reviewColumn} AND d.created_at > r.document_uploaded_at
      WHERE r.company_id = ${companyId}::uuid AND r.state = 'aprobado' ${onlyResources(Prisma.sql`d.applies`)} ${since}`,
  ]);

  const assignments = new Map<string, string[]>();
  for (const { resource_id, customer_id } of links) {
    const list = assignments.get(resource_id);
    if (list) list.push(customer_id);
    else assignments.set(resource_id, [customer_id]);
  }

  const reviews = new Map<string, Map<string, CustomerReview>>();
  for (const row of rows) {
    const byCustomer = reviews.get(row.document_id) ?? new Map<string, CustomerReview>();
    byCustomer.set(row.customer_id, {
      state: row.state,
      customerName: row.customer_name,
      reason: row.reason,
      presentedTo: row.presented_to,
      byName: row.by_name,
      at: row.at,
      onActivation: row.origin === 'activation',
    });
    reviews.set(row.document_id, byCustomer);
  }

  const approvedBefore = new Map<string, Set<string>>();
  for (const { document_id, customer_id } of previousApprovals) {
    const customers = approvedBefore.get(document_id);
    if (customers) customers.add(customer_id);
    else approvedBefore.set(document_id, new Set([customer_id]));
  }
  return { assignments, reviews, approvedBefore };
}
