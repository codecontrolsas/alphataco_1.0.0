/**
 * Conteo de los documentos de UN recurso (empleado o equipo).
 *
 * Fuente única de la regla "N de M al día": la comparten la cabecera de la ficha, la vista por bloques y
 * el gemelo del equipo, para que nunca muestren números distintos. Módulo sin directiva ni dependencias
 * de servidor.
 *
 * - M (`applicable`): documentos OBLIGATORIOS que hoy se le exigen (los opcionales y los que "ya no
 *   aplica" se ven, pero no cuentan).
 * - N (`valid`): obligatorios aprobados y vigentes (incluidos los que vencen en los próximos 30 días).
 * - Un documento presentado (en revisión) todavía NO está al día: cuenta aparte como `inReview`.
 */

export interface DocumentRowForSummary {
  isMissing: boolean;
  notApplicable?: boolean;
  mandatory: boolean;
  state: string | null;
  expiringSoon: boolean;
}

export interface DocumentCounts {
  overdue: number;
  expiringSoon: number;
  missing: number;
  rejected: number;
  inReview: number;
  ok: number;
}

export function countDocumentRows(rows: readonly DocumentRowForSummary[]): DocumentCounts {
  const out: DocumentCounts = { overdue: 0, expiringSoon: 0, missing: 0, rejected: 0, inReview: 0, ok: 0 };
  for (const row of rows) {
    if (row.notApplicable || !row.mandatory) continue;
    if (row.isMissing) out.missing += 1;
    else if (row.state === 'vencido') out.overdue += 1;
    else if (row.state === 'rechazado') out.rejected += 1;
    else if (row.state === 'presentado') out.inReview += 1;
    else if (row.expiringSoon) out.expiringSoon += 1;
    else out.ok += 1;
  }
  return out;
}

export interface DocumentSummary extends DocumentCounts {
  /** M: documentos obligatorios que hoy se le exigen al recurso. */
  applicable: number;
  /** N: obligatorios al día (aprobados y vigentes, incluidos los que vencen pronto). */
  valid: number;
}

export function summarizeDocumentRows(rows: readonly DocumentRowForSummary[]): DocumentSummary {
  const counts = countDocumentRows(rows);
  const applicable =
    counts.overdue + counts.expiringSoon + counts.missing + counts.rejected + counts.inReview + counts.ok;
  return { ...counts, applicable, valid: counts.ok + counts.expiringSoon };
}

/** Porcentaje al día, hacia abajo: 100 solo cuando están todos. `null` si no se exige ninguno. */
export function compliancePercent({ valid, applicable }: Pick<DocumentSummary, 'valid' | 'applicable'>): number | null {
  return applicable === 0 ? null : Math.floor((valid / applicable) * 100);
}
