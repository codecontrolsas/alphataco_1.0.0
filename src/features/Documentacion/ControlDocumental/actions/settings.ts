'use server';

import {
  REVIEW_TABLES,
  readDocumentControlSettings,
} from '@/features/Documentacion/shared/compliance/server/document-control.server';
import { reconcileDocumentStatus } from '@/features/Documentacion/shared/compliance/server/document-status.server';
import { checkPermissionServer } from '@/features/Permissions/actions/permissions.server';
import { Prisma } from '@/generated/prisma/client';
import { Logger } from '@/lib/logger';
import { prisma } from '@/shared/lib/prisma';
import { getSessionUserId } from '@/shared/lib/session';
import { getActiveCompanyId } from '@/shared/lib/tenant';
import { documentControlSchema, type DocumentControlInput } from '../schemas/review';

const logger = new Logger('features/Documentacion/ControlDocumental/settings');

const KINDS = ['Persona', 'Equipos'] as const;

/** Estado del control documental y a cuántos documentos alcanza encenderlo. */
export async function getDocumentControlOverview() {
  if (!(await checkPermissionServer('configuracion', 'control-documental', 'view'))) {
    throw new Error('No tenés permiso para ver el control documental.');
  }
  const companyId = await getActiveCompanyId();
  const withFile = { NOT: [{ document_path: null }, { document_path: '' }] };
  const [settings, canUpdate, employeeDocs, equipmentDocs, decisions, row] = await Promise.all([
    readDocumentControlSettings(prisma, companyId),
    checkPermissionServer('configuracion', 'control-documental', 'update'),
    prisma.documents_employees.count({
      where: { ...withFile, employees: { company_id: companyId, contractor_employee: { some: {} } } },
    }),
    prisma.documents_equipment.count({
      where: { ...withFile, vehicles: { company_id: companyId, contractor_equipment: { some: {} } } },
    }),
    prisma.document_customer_reviews.count({ where: { company_id: companyId, origin: 'review' } }),
    prisma.document_control_settings.findUnique({
      where: { company_id: companyId },
      select: { changed_at: true, changed_by: true },
    }),
  ]);
  const author = row?.changed_by
    ? await prisma.profile.findUnique({ where: { id: row.changed_by }, select: { fullname: true } })
    : null;
  return {
    enabled: settings.enabled,
    canUpdate,
    documents: employeeDocs + equipmentDocs,
    /** Revisiones hechas alguna vez: si las hay, se avisa qué pasa con ellas al volver a encender. */
    decisions,
    changedAt: row?.changed_at.toISOString() ?? null,
    changedBy: author?.fullname ?? null,
  };
}

export type DocumentControlOverview = Awaited<ReturnType<typeof getDocumentControlOverview>>;

/**
 * Enciende o apaga el control documental. Al encender se elige qué pasa con lo ya cargado: darlo por aprobado para cada
 * cliente al que está afectado el recurso, o dejar todo pendiente. Apagar no borra las decisiones.
 */
export async function updateDocumentControl(
  input: DocumentControlInput
): Promise<{ ok: true; approved: number } | { ok: false; error: string }> {
  const parsed = documentControlSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Datos inválidos' };
  if (!(await checkPermissionServer('configuracion', 'control-documental', 'update'))) {
    return { ok: false, error: 'No tenés permiso para cambiar el control documental.' };
  }
  const companyId = await getActiveCompanyId();
  const userId = await getSessionUserId();
  const { enabled } = parsed.data;
  const existing = parsed.data.enabled ? parsed.data.existing : null;

  try {
    const approved = await prisma.$transaction(
      async (tx) => {
        const now = new Date();
        const data = {
          enabled,
          // Apagar no toca el corte: si después se enciende dando todo por aprobado, se limpia.
          ...(existing === 'pending' ? { counts_from: now } : existing === 'approve' ? { counts_from: null } : {}),
          changed_by: userId,
          changed_at: now,
        };
        await tx.document_control_settings.upsert({
          where: { company_id: companyId },
          create: { company_id: companyId, ...data },
          update: data,
        });

        let count = 0;
        if (existing === 'approve') {
          for (const kind of KINDS) {
            const t = REVIEW_TABLES[kind];
            // Lo rechazado por un cliente sigue rechazado: solo se completa lo que no tenía decisión.
            count += await tx.$executeRaw`
              INSERT INTO document_customer_reviews AS r
                (company_id, ${t.reviewColumn}, customer_id, document_uploaded_at, state, resolved_at, resolved_by, origin)
              SELECT DISTINCT e.company_id, d.id, c.id, d.created_at, 'aprobado', now(), ${userId}::uuid, 'activation'
              FROM ${t.documents} d
              JOIN ${t.resources} e ON e.id = d.applies AND e.company_id = ${companyId}::uuid
              JOIN ${t.pivot} p ON p.${t.pivotResource} = e.id
              JOIN customers c ON c.id = p.contractor_id AND c.company_id = ${companyId}::uuid
              WHERE COALESCE(d.document_path, '') <> '' AND d.state::text <> 'rechazado'
              ON CONFLICT (${t.reviewColumn}, customer_id, document_uploaded_at) DO UPDATE SET
                state = 'aprobado', resolved_at = EXCLUDED.resolved_at, resolved_by = EXCLUDED.resolved_by,
                origin = 'activation', updated_at = now()
              WHERE r.state = 'presentado'`;
          }
        }
        await reconcileDocumentStatus(tx, companyId);
        return count;
      },
      { maxWait: 15_000, timeout: 120_000 }
    );
    logger.info('Control documental actualizado', { data: { companyId, enabled, existing, approved } });
    return { ok: true, approved };
  } catch (error) {
    logger.error('Error al cambiar el control documental', { data: { error, enabled } });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2028') {
      return { ok: false, error: 'Hay demasiados documentos para procesar a la vez. Probá de nuevo en unos minutos.' };
    }
    return { ok: false, error: 'No se pudo guardar el cambio. Probá de nuevo.' };
  }
}
