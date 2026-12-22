import 'server-only';

import { evaluateResource } from '@/features/Documentacion/shared/compliance/evaluation';
import { prisma } from '@/shared/lib/prisma';
import { arCurrentPeriod, arToday } from '../../shared/compliance/dates';
import {
  asAssignedTo,
  customerReviewState,
  customersForType,
  docsForCustomer,
  type CustomerReview,
  type CustomerReviewState,
  type DocumentControl,
} from '../../shared/compliance/document-control';
import { loadComplianceDataset } from '../../shared/compliance/server/dataset.server';
import type { ComplianceApplies, ComplianceDoc } from '../../shared/compliance/types';

/** Estado de un documento para un cliente, con lo que manda sobre la decisión: falta o está vencido. */
export type ReviewItemState = CustomerReviewState | 'faltante' | 'vencido';

/** Dato serializable de una decisión, para mostrarlo en el navegador. */
export interface ReviewInfo {
  reason: string | null;
  presentedTo: string | null;
  byName: string | null;
  at: string | null;
  onActivation: boolean;
}

export interface ReviewItem {
  /** `null` si falta cargarlo. */
  documentId: string | null;
  uploadedAt: string | null;
  typeId: string;
  typeName: string;
  required: boolean;
  state: ReviewItemState;
  validityDay: string | null;
  period: string | null;
  review: ReviewInfo | null;
}

function toInfo(review: CustomerReview | undefined): ReviewInfo | null {
  if (!review) return null;
  const { reason, presentedTo, byName, at, onActivation } = review;
  return { reason, presentedTo, byName, at: at?.toISOString() ?? null, onActivation };
}

const reviewOf = (doc: ComplianceDoc, customerId: string, control: DocumentControl) =>
  toInfo(control.reviews.get(doc.id)?.get(customerId));

/** Lo que pide acción primero. */
const STATE_RANK: Record<ReviewItemState, number> = {
  rechazado: 0,
  sin_presentar: 1,
  presentado: 2,
  faltante: 3,
  vencido: 4,
  aprobado: 5,
};

/** Documentos de UN recurso frente a UN cliente, con su estado. `null` sin control documental o sin afectación. */
export async function loadCustomerReviewItems(
  companyId: string,
  kind: ComplianceApplies,
  resourceId: string,
  customerId: string
): Promise<ReviewItem[] | null> {
  const [dataset, types] = await Promise.all([
    loadComplianceDataset(prisma, { companyId, kind, resourceIds: [resourceId] }),
    prisma.document_types.findMany({
      where: { applies: kind, company_id: companyId },
      select: { id: true, name: true },
    }),
  ]);
  const { control } = dataset;
  const resource = dataset.resources.find((r) => r.id === resourceId);
  if (!control || !resource || !control.assignments.get(resourceId)?.includes(customerId)) return null;

  const names = new Map(types.map((t) => [t.id, t.name]));
  const docs = docsForCustomer(dataset.docsByResource.get(resourceId) ?? [], customerId, control);
  const { requirements } = evaluateResource(asAssignedTo(resource, customerId), dataset.types, docs, {
    today: arToday(),
    period: arCurrentPeriod(),
  });

  return requirements
    .map(({ typeId, required, state, doc }): ReviewItem => {
      const reviewState = doc ? customerReviewState(doc.id, customerId, control) : 'faltante';
      return {
        documentId: doc?.id ?? null,
        uploadedAt: doc?.createdAt.toISOString() ?? null,
        typeId,
        typeName: names.get(typeId) ?? 'Documento',
        required,
        // Rechazado o vencido lo dice el motor (también cubre estados guardados viejos); el resto, la decisión del cliente.
        state: state === 'faltante' || state === 'vencido' || state === 'rechazado' ? state : reviewState,
        validityDay: doc?.validityDay ?? null,
        period: doc?.period ?? null,
        review: doc ? reviewOf(doc, customerId, control) : null,
      };
    })
    .sort((a, b) => STATE_RANK[a.state] - STATE_RANK[b.state] || a.typeName.localeCompare(b.typeName, 'es'));
}

export interface DocumentCustomerState {
  customerId: string;
  customerName: string;
  state: CustomerReviewState;
  review: ReviewInfo | null;
}

/**
 * Estado de UN documento frente a cada cliente al que le corresponde. `null` sin control documental, si el documento no es
 * del recurso o si ya no le aplica a ningún cliente.
 */
export async function loadDocumentCustomerStates(
  companyId: string,
  kind: ComplianceApplies,
  resourceId: string,
  documentId: string
): Promise<{ uploadedAt: string; customers: DocumentCustomerState[] } | null> {
  const dataset = await loadComplianceDataset(prisma, { companyId, kind, resourceIds: [resourceId] });
  const { control } = dataset;
  const resource = dataset.resources.find((r) => r.id === resourceId);
  const doc = dataset.docsByResource.get(resourceId)?.find((d) => d.id === documentId);
  const type = dataset.types.find((t) => t.id === doc?.typeId);
  if (!control || !resource || !doc || !type) return null;

  const ids = customersForType(type, resource, control);
  const customers = await prisma.customers.findMany({
    where: { id: { in: ids }, company_id: companyId },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
  return {
    uploadedAt: doc.createdAt.toISOString(),
    customers: customers.map((c) => ({
      customerId: c.id,
      customerName: c.name,
      state: customerReviewState(documentId, c.id, control),
      review: reviewOf(doc, c.id, control),
    })),
  };
}
