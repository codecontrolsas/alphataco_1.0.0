import type { DocumentCategory } from '../lib/document-categories';
import type { DocumentRowForSummary } from './summary';

/** Una fila del legajo (documento o faltante) lista para enviar al navegador. */
export interface DossierRow extends DocumentRowForSummary {
  /** Id del documento, o `missing:…` si falta. */
  id: string;
  typeId: string;
  name: string;
  category: DocumentCategory;
  monthly: boolean;
  isPrivate: boolean;
  period: string | null;
  /** ISO, o `null` si no vence. */
  validity: string | null;
  denyReason: string | null;
  requestedBy: string | null;
  notApplicable: boolean;
  /** Documento vigente que lo reemplaza: no se pide y no cuenta. */
  replacedBy: string | null;
}

export type DossierFilter = 'overdue' | 'missing' | 'rejected' | 'inReview' | 'expiringSoon' | 'ok';

/** Estado de una fila obligatoria. Mismo reparto que `countDocumentRows`. */
export function dossierFilterOf(row: DossierRow): DossierFilter {
  if (row.isMissing) return 'missing';
  if (row.state === 'vencido') return 'overdue';
  if (row.state === 'rechazado') return 'rejected';
  if (row.state === 'presentado') return 'inReview';
  return row.expiringSoon ? 'expiringSoon' : 'ok';
}

/** ¿Cuenta para la completitud? Obligatorio y exigido hoy. */
export function countsForDossier(row: DossierRow): boolean {
  return row.mandatory && !row.notApplicable;
}
