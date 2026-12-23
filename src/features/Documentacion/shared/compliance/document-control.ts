import { typeAppliesTo } from './applicability';
import type { ComplianceDoc, ComplianceResource, ComplianceType } from './types';

/**
 * Control documental por cliente (ticket 967). Módulo puro: recibe datos ya cargados.
 *
 * Dos caminos:
 * - SIN control: la empresa solo sube documentos y recibe avisos de vencimiento. Lo cargado vale como aprobado mientras
 *   esté vigente; «presentado» no existe.
 * - CON control: cada documento se presenta, aprueba o rechaza POR CLIENTE. El mismo documento puede estar aprobado para
 *   uno y rechazado para otro.
 */

/** Pivote de afectación a clientes según el tipo de recurso. */
export const CUSTOMER_PIVOT = {
  Persona: 'contractor_employee',
  Equipos: 'contractor_equipment',
} as const;

/** El recurso tal cual, pero afectado únicamente a `customerId`. */
export function asAssignedTo(resource: ComplianceResource, customerId: string): ComplianceResource {
  if (resource.applies === 'Empresa') return resource;
  return { ...resource, relations: { ...resource.relations, [CUSTOMER_PIVOT[resource.applies]]: [customerId] } };
}

/** Lo que decidió un cliente sobre la carga actual de un documento. */
export interface CustomerReview {
  state: 'presentado' | 'aprobado' | 'rechazado';
  customerName: string;
  reason: string | null;
  /** A quién se presentó: el cliente o su estudio auditor. */
  presentedTo: string | null;
  /** Quién hizo el último paso. */
  byName: string | null;
  at: Date | null;
  /** Aprobado en bloque al encender el control, no por una revisión. */
  onActivation: boolean;
}

/** Estado de un documento para un cliente; `sin_presentar` = todavía no hay decisión ni presentación. */
export type CustomerReviewState = CustomerReview['state'] | 'sin_presentar';

export interface DocumentControl {
  /** Clientes a los que está afectado cada recurso. */
  assignments: ReadonlyMap<string, readonly string[]>;
  /** Decisiones vigentes por documento y cliente. */
  reviews: ReadonlyMap<string, ReadonlyMap<string, CustomerReview>>;
  /** Clientes que aprobaron una carga anterior de cada documento (la actual es su renovación). */
  approvedBefore: ReadonlyMap<string, ReadonlySet<string>>;
}

/** Estados guardados que no dicen nada sobre una aprobación: los que escribe la carga. */
function isJustUploaded(state: string | null): boolean {
  return state === null || state === 'presentado' || state === 'pendiente' || state === 'aprobado';
}

/** Clientes del recurso a los que les corresponde este tipo de documento. */
export function customersForType(
  type: ComplianceType,
  resource: ComplianceResource,
  control: DocumentControl
): string[] {
  return (control.assignments.get(resource.id) ?? []).filter((id) => typeAppliesTo(type, asAssignedTo(resource, id)));
}

/**
 * Estado GENERAL de un documento, el que muestran las listas y la ficha. Sin control, lo cargado queda aprobado. Con
 * control manda el cliente más urgente: rechazado para alguno → rechazado; aprobado para todos (o sin clientes a los que
 * presentarlo) → aprobado; si no, presentado (en revisión). El vencimiento lo decide después el motor.
 */
export function generalStoredState(
  doc: ComplianceDoc,
  type: ComplianceType | undefined,
  resource: ComplianceResource | undefined,
  control: DocumentControl | null
): string | null {
  if (!isJustUploaded(doc.storedState)) return doc.storedState;
  if (!control || !type || !resource) return 'aprobado';
  const reviews = control.reviews.get(doc.id);
  const states = customersForType(type, resource, control).map((id) => reviews?.get(id)?.state);
  if (states.includes('rechazado')) return 'rechazado';
  return states.every((state) => state === 'aprobado') ? 'aprobado' : 'presentado';
}

/** Motivo de los rechazos vigentes del documento: "Cliente: motivo". */
export function generalDenyReason(
  doc: ComplianceDoc,
  customerIds: readonly string[],
  control: DocumentControl
): string | null {
  const reviews = control.reviews.get(doc.id);
  const reasons = customerIds.flatMap((id) => {
    const review = reviews?.get(id);
    return review?.state === 'rechazado' ? [`${review.customerName}: ${review.reason ?? 'sin motivo'}`] : [];
  });
  return reasons.length > 0 ? reasons.join(' · ') : null;
}

/** Los documentos con el estado que tienen para UN cliente. Sin control se devuelven como están. */
export function docsForCustomer(
  docs: readonly ComplianceDoc[],
  customerId: string,
  control: DocumentControl | null
): readonly ComplianceDoc[] {
  if (!control) return docs;
  return docs.map((doc) =>
    isJustUploaded(doc.uploadState)
      ? {
          ...doc,
          storedState: control.reviews.get(doc.id)?.get(customerId)?.state ?? 'presentado',
          approvedBefore: control.approvedBefore.get(doc.id)?.has(customerId) ?? false,
        }
      : doc
  );
}

/** Estado del documento para el cliente, distinguiendo lo que todavía no se presentó. */
export function customerReviewState(docId: string, customerId: string, control: DocumentControl): CustomerReviewState {
  return control.reviews.get(docId)?.get(customerId)?.state ?? 'sin_presentar';
}
