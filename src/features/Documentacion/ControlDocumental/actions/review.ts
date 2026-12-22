'use server';

import { arToday } from '@/features/Documentacion/shared/compliance/dates';
import {
  REVIEW_TABLES,
  readDocumentControlSettings,
} from '@/features/Documentacion/shared/compliance/server/document-control.server';
import { refreshDocumentStatus } from '@/features/Documentacion/shared/compliance/server/document-status.server';
import { Prisma } from '@/generated/prisma/client';
import { Logger } from '@/lib/logger';
import { prisma } from '@/shared/lib/prisma';
import { getSessionUserId } from '@/shared/lib/session';
import { getActiveCompanyId } from '@/shared/lib/tenant';
import { z } from 'zod';
import { getReviewAccess } from '../lib/review-access.server';
import { loadCustomerReviewItems } from '../lib/review-items.server';
import { reviewDocumentsSchema, type ReviewDecision, type ReviewDocumentsInput } from '../schemas/review';

const logger = new Logger('features/Documentacion/ControlDocumental/review');

const STATE_BY_DECISION = { present: 'presentado', approve: 'aprobado', reject: 'rechazado' } as const satisfies Record<
  ReviewDecision,
  string
>;

const detailSchema = z.object({
  kind: z.enum(['Persona', 'Equipos']),
  resourceId: z.string().uuid(),
  customerId: z.string().uuid(),
});

/** Documentos de una persona o un equipo frente a un cliente, para revisarlos. */
export async function getCustomerReviewDetail(input: z.infer<typeof detailSchema>) {
  const { kind, resourceId, customerId } = detailSchema.parse(input);
  const access = await getReviewAccess(kind);
  if (!access.canView) throw new Error('No tenés permiso para ver la revisión por cliente.');
  const items = await loadCustomerReviewItems(await getActiveCompanyId(), kind, resourceId, customerId);
  return { items, canReview: access.canReview };
}

export type CustomerReviewDetail = Awaited<ReturnType<typeof getCustomerReviewDetail>>;

/**
 * Presenta, aprueba o rechaza documentos, cada uno para su cliente. Solo decide sobre la carga que se estaba mirando, de
 * recursos afectados a ese cliente; aprobar exige que el documento esté vigente. Devuelve cuántos se guardaron de los pedidos.
 */
export async function saveDocumentReviews(
  input: ReviewDocumentsInput
): Promise<{ ok: true; saved: number; skipped: number } | { ok: false; error: string }> {
  const parsed = reviewDocumentsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' };
  const { kind, documents, decision, reason, presentedTo } = parsed.data;

  const { canReview } = await getReviewAccess(kind);
  if (!canReview) return { ok: false, error: 'No tenés permiso para revisar documentos por cliente.' };

  const companyId = await getActiveCompanyId();
  const userId = await getSessionUserId();
  const t = REVIEW_TABLES[kind];
  const state = STATE_BY_DECISION[decision];
  const resolved = decision !== 'present';

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const settings = await readDocumentControlSettings(tx, companyId);
        if (!settings.enabled) return null;

        const rows = await tx.$queryRaw<
          Array<{ document_id: string; resource_id: string; type_id: string | null; customer_name: string }>
        >`
          WITH saved AS (
            INSERT INTO document_customer_reviews AS r
              (company_id, ${t.reviewColumn}, customer_id, document_uploaded_at, state, presented_to, presented_at,
               presented_by, resolved_at, resolved_by, reason)
            SELECT ${companyId}::uuid, d.id, c.id, d.created_at, ${state},
                   ${resolved ? null : presentedTo || null}::text,
                   ${resolved ? Prisma.sql`NULL::timestamptz` : Prisma.sql`now()`}, ${resolved ? null : userId}::uuid,
                   ${resolved ? Prisma.sql`now()` : Prisma.sql`NULL::timestamptz`}, ${resolved ? userId : null}::uuid,
                   ${decision === 'reject' ? reason : null}::text
            FROM unnest(${documents.map((d) => d.id)}::uuid[], ${documents.map((d) => d.uploadedAt)}::text[],
                        ${documents.map((d) => d.customerId)}::uuid[]) AS i(id, uploaded_at, customer_id)
            JOIN ${t.documents} d ON d.id = i.id
              AND date_trunc('milliseconds', d.created_at) = i.uploaded_at::timestamptz
              AND COALESCE(d.document_path, '') <> ''
            JOIN ${t.resources} e ON e.id = d.applies AND e.company_id = ${companyId}::uuid
            JOIN customers c ON c.id = i.customer_id AND c.company_id = ${companyId}::uuid
            JOIN document_types dt ON dt.id = d.id_document_types
            WHERE EXISTS (SELECT 1 FROM ${t.pivot} p WHERE p.${t.pivotResource} = e.id AND p.contractor_id = c.id)
              AND (${decision !== 'approve'} OR NOT dt.explired OR d.validity IS NULL
                   OR (d.validity AT TIME ZONE 'America/Argentina/Buenos_Aires')::date >= ${arToday()}::date)
            ON CONFLICT (${t.reviewColumn}, customer_id, document_uploaded_at) DO UPDATE SET
              state = EXCLUDED.state,
              presented_to = COALESCE(EXCLUDED.presented_to, r.presented_to),
              presented_at = COALESCE(EXCLUDED.presented_at, r.presented_at),
              presented_by = COALESCE(EXCLUDED.presented_by, r.presented_by),
              resolved_at = EXCLUDED.resolved_at,
              resolved_by = EXCLUDED.resolved_by,
              reason = EXCLUDED.reason,
              origin = 'review',
              updated_at = now()
            RETURNING ${t.reviewColumn} AS document_id, r.customer_id
          )
          SELECT d.id::text AS document_id, d.applies::text AS resource_id, d.id_document_types::text AS type_id,
                 c.name AS customer_name
          FROM saved s
          JOIN ${t.documents} d ON d.id = s.document_id
          JOIN customers c ON c.id = s.customer_id`;

        if (rows.length > 0 && resolved) {
          await tx.document_audit_events.createMany({
            data: rows.map((row) => ({
              company_id: companyId,
              resource_kind: kind,
              document_id: row.document_id,
              resource_id: row.resource_id,
              document_type_id: row.type_id,
              event: decision === 'approve' ? 'approved' : 'rejected',
              actor_id: userId,
              actor_kind: 'user',
              detail: decision === 'reject' ? `${row.customer_name}: ${reason}` : row.customer_name,
            })),
          });
        }
        await refreshDocumentStatus(tx, kind, { ids: [...new Set(rows.map((row) => row.resource_id))], companyId });
        return rows.length;
      },
      { maxWait: 15_000, timeout: 60_000 }
    );

    if (result === null) return { ok: false, error: 'La empresa no tiene encendido el control documental.' };
    if (result === 0) {
      return {
        ok: false,
        error: 'No se guardó nada: el documento cambió, está vencido o el recurso ya no está afectado a este cliente.',
      };
    }
    return { ok: true, saved: result, skipped: documents.length - result };
  } catch (error) {
    logger.error('Error al guardar la revisión', { data: { error, kind, decision } });
    return { ok: false, error: 'No se pudo guardar la revisión. Probá de nuevo.' };
  }
}
