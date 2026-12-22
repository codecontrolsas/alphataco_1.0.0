import type { DocumentSummary } from '../compliance/summary';
import { documentStatusFromSummary, isDocumentStatusKey, type DocumentStatusKey } from './document-status-ui';

/**
 * Estado a mostrar. Si el usuario ve todo el legajo manda el conteo (así estado y números nunca se
 * contradicen); si ve una parte, el estado guardado, que se calcula con todos los documentos.
 */
export function resolveDocumentStatus(
  status: string | null | undefined,
  summary: DocumentSummary | null | undefined,
  partial: boolean
): DocumentStatusKey | null {
  const stored = isDocumentStatusKey(status) ? status : null;
  const derived = summary ? documentStatusFromSummary(summary) : null;
  return partial ? stored ?? derived : derived ?? stored;
}

/** Lo que no está al día, por estado: "2 vencidos", "1 faltante"… */
export function summaryBreakdown(summary: DocumentSummary): string[] {
  const parts: string[] = [];
  if (summary.overdue > 0) parts.push(`${summary.overdue} ${summary.overdue === 1 ? 'vencido' : 'vencidos'}`);
  if (summary.missing > 0) parts.push(`${summary.missing} ${summary.missing === 1 ? 'faltante' : 'faltantes'}`);
  if (summary.rejected > 0) parts.push(`${summary.rejected} ${summary.rejected === 1 ? 'rechazado' : 'rechazados'}`);
  if (summary.inReview > 0) parts.push(`${summary.inReview} en revisión`);
  return parts;
}
