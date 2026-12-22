import 'server-only';

import { EXPIRING_SOON_DAYS } from '@/features/Documentacion/shared/lib/document-expiry';
import { prisma } from '@/shared/lib/prisma';
import { getActiveCompanyId } from '@/shared/lib/tenant';
import { typeAppliesTo } from '../../shared/compliance/applicability';
import { arCurrentPeriod, arToday, daysUntil } from '../../shared/compliance/dates';
import { deriveState, evaluateResource } from '../../shared/compliance/evaluation';
import { loadComplianceDataset } from '../../shared/compliance/server/dataset.server';
import { REPLACED_BY_FALLBACK } from '../../shared/compliance/server/document-entries.server';
import { canSeePrivateDocumentTypes } from '../../shared/lib/document-permissions';
import type { ComplianceKind, DocumentState } from '../../shared/compliance/types';

/**
 * Lectura DERIVADA de un documento real para la ficha: su estado se calcula con el motor (vencido
 * por fecha, hora argentina) y "Ya no aplica" sale de la aplicabilidad actual del tipo al recurso,
 * no de una columna guardada.
 */
export interface DocumentDerivedView {
  /** Nunca `faltante`: un documento real siempre tiene archivo. */
  state: Exclude<DocumentState, 'faltante'>;
  /** El tipo de documento hoy no le aplica al recurso (cambió su función o condición). */
  notApplicable: boolean;
  /** No está vigente y no se pide porque otro documento vigente lo reemplaza: nombre de ese tipo. */
  replacedBy: string | null;
  /** Vigente y vence dentro de `EXPIRING_SOON_DAYS`. */
  expiringSoon: boolean;
  /** Días hasta el vencimiento (negativo si venció); `null` si el tipo no vence o no hay fecha. */
  daysToExpiry: number | null;
  /** La empresa usa el control documental por cliente. */
  hasControl: boolean;
}

const RESOURCE_KIND = { Persona: 'employee', Equipos: 'vehicle', Empresa: 'company' } as const;

/** Nombre del tipo que reemplaza al documento; genérico si es privado y el usuario no puede verlo. */
async function replacementName(typeId: string, companyId: string, kind: ComplianceKind): Promise<string> {
  const type = await prisma.document_types.findFirst({
    where: { id: typeId, company_id: companyId },
    select: { name: true, private: true },
  });
  if (!type || (type.private && !(await canSeePrivateDocumentTypes(RESOURCE_KIND[kind])))) return REPLACED_BY_FALLBACK;
  return type.name;
}

/**
 * Vista derivada del documento `documentId` del recurso `resourceId` (para `Empresa`, el id de la
 * empresa activa). `null` si el documento no tiene archivo o el recurso no es de la empresa activa.
 */
export async function getDocumentDerivedView(
  kind: ComplianceKind,
  resourceId: string,
  documentId: string
): Promise<DocumentDerivedView | null> {
  const companyId = await getActiveCompanyId();
  const dataset = await loadComplianceDataset(prisma, { companyId, kind, resourceIds: [resourceId] });

  const resource = dataset.resources.find((r) => r.id === resourceId);
  if (!resource) return null;
  const doc = (dataset.docsByResource.get(resourceId) ?? []).find((d) => d.id === documentId);
  if (!doc) return null;
  const type = dataset.types.find((t) => t.id === doc.typeId);
  if (!type) {
    return {
      state: 'aprobado',
      notApplicable: true,
      replacedBy: null,
      expiringSoon: false,
      daysToExpiry: null,
      hasControl: false,
    };
  }

  const today = arToday();
  const state = deriveState(type, doc, today);
  if (state === 'faltante') return null;
  const daysToExpiry = type.hasExpiry && doc.validityDay ? daysUntil(doc.validityDay, today) : null;
  const expiringSoon =
    (state === 'presentado' || state === 'aprobado') &&
    daysToExpiry !== null &&
    daysToExpiry >= 0 &&
    daysToExpiry <= EXPIRING_SOON_DAYS;

  const { replaced } = evaluateResource(resource, dataset.types, dataset.docsByResource.get(resourceId) ?? [], {
    today,
    period: arCurrentPeriod(),
  });
  const cover = replaced.find((r) => r.doc?.id === documentId)?.by;
  const replacedBy = cover ? await replacementName(cover.typeId, companyId, kind) : null;

  return {
    state,
    notApplicable: !typeAppliesTo(type, resource),
    replacedBy,
    expiringSoon,
    daysToExpiry,
    hasControl: dataset.control !== null,
  };
}
