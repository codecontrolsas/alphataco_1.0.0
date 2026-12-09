import { Prisma } from '@/generated/prisma/client';

/**
 * Qué precio regía en una fecha, a partir del historial de revisiones de un ítem.
 *
 * Una revisión dice "desde `valid_from` el precio es `price`". El precio de un día es el de la
 * revisión con la `valid_from` más reciente que no sea posterior a ese día; si hay dos con la
 * misma fecha, gana la última cargada (una corrección del mismo día pisa a la anterior).
 *
 * Funciones puras: las usan la escritura de revisiones, el job que activa los precios futuros y
 * las certificaciones, que tienen que cobrar cada parte al precio de su fecha y no al de hoy.
 */
export interface RevisionPoint {
  id: string;
  price: Prisma.Decimal;
  /** `@db.Date`: medianoche UTC del día. */
  valid_from: Date;
  created_at: Date;
}

const DAY_KEY_LENGTH = 10;

/** `YYYY-MM-DD` de una columna `@db.Date` (llega como medianoche UTC). */
export function dayKey(date: Date): string {
  return date.toISOString().slice(0, DAY_KEY_LENGTH);
}

/** Orden cronológico: por vigencia y, a igual vigencia, por momento de carga. */
function compareRevisions(a: RevisionPoint, b: RevisionPoint): number {
  const byDay = dayKey(a.valid_from).localeCompare(dayKey(b.valid_from));
  if (byDay !== 0) return byDay;
  return a.created_at.getTime() - b.created_at.getTime();
}

/**
 * La revisión que rige en `day` (`YYYY-MM-DD`), o `null` si todas empiezan después.
 */
export function revisionAt<T extends RevisionPoint>(revisions: readonly T[], day: string): T | null {
  let best: T | null = null;
  for (const revision of revisions) {
    if (dayKey(revision.valid_from) > day) continue;
    if (!best || compareRevisions(revision, best) > 0) best = revision;
  }
  return best;
}

/**
 * La revisión que tiene que quedar como vigente hoy (`is_current`).
 *
 * Si todavía no empezó ninguna (un ítem dado de alta con un precio que rige desde mañana), la
 * vigente es la primera: el ítem necesita un precio y no hay uno anterior que conservar.
 */
export function currentRevision<T extends RevisionPoint>(revisions: readonly T[], today: string): T | null {
  const atToday = revisionAt(revisions, today);
  if (atToday) return atToday;
  let earliest: T | null = null;
  for (const revision of revisions) {
    if (!earliest || compareRevisions(revision, earliest) < 0) earliest = revision;
  }
  return earliest;
}

/**
 * Precio de un día. Sin ninguna revisión vigente ese día (el parte es anterior al alta del
 * ítem, o el ítem es anterior al historial), se usa la primera revisión y, si no hay historial,
 * el precio cargado en el ítem.
 */
export function priceAt(revisions: readonly RevisionPoint[], day: string, fallback: Prisma.Decimal): Prisma.Decimal {
  return currentRevision(revisions, day)?.price ?? fallback;
}

/** Agrupa revisiones por ítem, para resolver muchos precios con una sola consulta. */
export function groupByItem<T extends RevisionPoint & { service_item_id: string }>(
  revisions: readonly T[]
): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const revision of revisions) {
    const list = map.get(revision.service_item_id);
    if (list) list.push(revision);
    else map.set(revision.service_item_id, [revision]);
  }
  return map;
}
