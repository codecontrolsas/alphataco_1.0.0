import { parseValidity } from '../compliance/dates';

/** Fila mínima para decidir si un documento cuenta como VIGENTE. */
export interface DocumentCurrencyRow {
  state: string | null;
  validity: Date | string | null;
}

/**
 * `true` si el documento cuenta como vigente: no rechazado ni vencido y, si el tipo vence, su
 * fecha de vencimiento (día argentino) todavía no pasó. El día del vencimiento vale.
 *
 * Es la MISMA regla en tres lugares (plan de escritura de la carga multirrecurso, listado de
 * recursos renovables y renovación en lote): vive acá una sola vez para que no diverjan.
 */
export function isCurrentDocumentRow(row: DocumentCurrencyRow, hasExpiry: boolean, today: string): boolean {
  if (row.state === 'vencido' || row.state === 'rechazado') return false;
  if (!hasExpiry) return true;
  const day = parseValidity(row.validity);
  return day === null || day >= today;
}
