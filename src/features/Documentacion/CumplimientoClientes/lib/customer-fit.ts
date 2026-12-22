import {
  CUSTOMER_PIVOT,
  asAssignedTo,
  customerReviewState,
  docsForCustomer,
  type CustomerReview,
  type DocumentControl,
} from '@/features/Documentacion/shared/compliance/document-control';
import { evaluateResource } from '@/features/Documentacion/shared/compliance/evaluation';
import type {
  ComplianceDoc,
  ComplianceResource,
  ComplianceType,
  DocumentState,
} from '@/features/Documentacion/shared/compliance/types';
import { formatArgentinaDay } from '@/shared/lib/argentina-time';

/**
 * Cumplimiento documental de un recurso FRENTE A UN CLIENTE, en un período.
 *
 * Módulo puro (sin Prisma ni `server-only`): reusa el motor de cumplimiento con un recurso "simulado" que está
 * afectado SOLO a ese cliente. Así se le exigen los tipos generales y los que el cliente pide (condición «Clientes»),
 * y no los que piden otros clientes. Sirve igual para un recurso ya afectado que para uno que se quiere sumar.
 *
 * Supuesto de negocio: el "contrato/operadora" de otros sistemas es el CLIENTE de Alphataco.
 */

export type FitResourceKind = keyof typeof CUSTOMER_PIVOT;

/**
 * - `ok`: cumple durante todo el período.
 * - `expiring`: cumple hoy, pero algo vence dentro del período (o, sin período, en los próximos 30 días).
 * - `review`: está todo cargado, pero el cliente todavía no aprobó algo (solo con control documental).
 * - `blocked`: falta, está rechazado o vencido algún documento obligatorio.
 */
export type CustomerFitStatus = 'ok' | 'expiring' | 'review' | 'blocked';

export interface FitIssue {
  typeId: string;
  state: DocumentState;
  /** Vencimiento `YYYY-MM-DD` del documento, si tiene. */
  validityDay: string | null;
  /** Con control documental: qué pasó con el documento para este cliente. */
  review?: CustomerReview;
  /** Con control documental: cargado, pero todavía no se le presentó al cliente. */
  notPresented?: boolean;
}

export interface CustomerFit {
  status: CustomerFitStatus;
  /** Obligatorios que hoy no se cumplen (faltante, rechazado o vencido). */
  blocking: FitIssue[];
  /** Obligatorios cargados que el cliente todavía no aprobó. Vacío sin control documental. */
  review: FitIssue[];
  /** Obligatorios vigentes que vencen dentro del período o pronto. */
  expiring: FitIssue[];
  mandatoryTotal: number;
}

export interface FitWindow {
  /** `YYYY-MM-DD` de inicio (hora argentina). */
  from: string;
  /** `YYYY-MM-DD` de fin, inclusive. Igual a `from` para "hoy". */
  to: string;
  /** `YYYY-MM` que se usa para los tipos mensuales (el del día de inicio). */
  period: string;
}

const BLOCKING_STATES: ReadonlySet<DocumentState> = new Set(['faltante', 'rechazado', 'vencido']);

function toIssue(req: { typeId: string; state: DocumentState; doc: ComplianceDoc | null }): FitIssue {
  return { typeId: req.typeId, state: req.state, validityDay: req.doc?.validityDay ?? null };
}

/** Suma los problemas de tipos que todavía no están en la lista (un mismo reemplazo puede cubrir varios). */
function addMissingTypes(issues: FitIssue[], extra: FitIssue[]): FitIssue[] {
  const result = [...issues];
  for (const issue of extra) {
    if (!result.some((i) => i.typeId === issue.typeId)) result.push(issue);
  }
  return result;
}

/**
 * Evalúa al recurso para el cliente en la ventana. Se evalúa dos veces: al inicio (lo que hoy no se cumple bloquea) y
 * al fin (lo vigente al inicio que ya venció al fin "vence durante el período"). Si la ventana es de un día, "por
 * vencer" usa la marca del motor (vence en los próximos 30 días).
 */
export function evaluateCustomerFit(
  resource: ComplianceResource,
  customerId: string,
  types: readonly ComplianceType[],
  allDocs: readonly ComplianceDoc[],
  window: FitWindow,
  control: DocumentControl | null = null
): CustomerFit {
  const docs = docsForCustomer(allDocs, customerId, control);
  const simulated = asAssignedTo(resource, customerId);
  const atStart = evaluateResource(simulated, types, docs, { today: window.from, period: window.period });
  const mandatoryAtStart = atStart.requirements.filter((r) => r.required);
  const withReview = (req: Parameters<typeof toIssue>[0]): FitIssue => ({
    ...toIssue(req),
    review: req.doc ? control?.reviews.get(req.doc.id)?.get(customerId) : undefined,
  });
  const blocking = mandatoryAtStart.filter((r) => BLOCKING_STATES.has(r.state)).map(withReview);
  const review = control
    ? mandatoryAtStart
        .filter((r) => r.state === 'presentado')
        .map((r) => ({
          ...withReview(r),
          notPresented: r.doc !== null && customerReviewState(r.doc.id, customerId, control) === 'sin_presentar',
        }))
    : [];

  // Lo que hoy cubre un reemplazo: si deja de estar cubierto, el que vence es el reemplazo.
  const replacedAtStart = atStart.replaced.filter((r) => r.required);
  const coverIssue = (r: (typeof replacedAtStart)[number]): FitIssue => ({
    typeId: r.by.typeId,
    state: 'aprobado',
    validityDay: r.by.doc.validityDay,
  });

  let expiring: FitIssue[];
  if (window.to > window.from) {
    const atEnd = evaluateResource(simulated, types, docs, { today: window.to, period: window.period });
    const endState = new Map(atEnd.requirements.map((r) => [r.typeId, r.state]));
    expiring = mandatoryAtStart
      .filter((r) => !BLOCKING_STATES.has(r.state) && endState.get(r.typeId) === 'vencido')
      .map(toIssue);
    const uncovered = replacedAtStart.filter((r) => BLOCKING_STATES.has(endState.get(r.typeId) ?? 'aprobado'));
    expiring = addMissingTypes(expiring, uncovered.map(coverIssue));
  } else {
    expiring = mandatoryAtStart.filter((r) => r.expiringSoon).map(toIssue);
    expiring = addMissingTypes(expiring, replacedAtStart.filter((r) => r.by.expiringSoon).map(coverIssue));
  }

  const byDate = (a: FitIssue, b: FitIssue) => (a.validityDay ?? '').localeCompare(b.validityDay ?? '');
  expiring.sort(byDate);

  return {
    status: blocking.length > 0 ? 'blocked' : review.length > 0 ? 'review' : expiring.length > 0 ? 'expiring' : 'ok',
    blocking,
    review,
    expiring,
    mandatoryTotal: atStart.mandatoryTotal,
  };
}

/** Orden de gravedad para ordenar listas (lo que bloquea primero). */
export const FIT_STATUS_RANK: Record<CustomerFitStatus, number> = {
  blocked: 0,
  review: 1,
  expiring: 2,
  ok: 3,
};

/** Textos de cada estado. `window` cambia el de "por vencer": en un período es "vence durante el período". */
export function fitStatusLabel(status: CustomerFitStatus, hasWindow = false): string {
  if (status === 'ok') return hasWindow ? 'Cumple todo el período' : 'Cumple';
  if (status === 'review') return 'En revisión';
  if (status === 'expiring') return hasWindow ? 'Vence durante el período' : 'Por vencer';
  return 'No cumple';
}

/** Texto corto del problema de un documento, sin el nombre del tipo. */
export function issueStateLabel(issue: FitIssue): string {
  if (issue.state === 'faltante') return 'Falta cargar';
  if (issue.state === 'rechazado') return 'Rechazado';
  if (issue.state === 'vencido') return 'Vencido';
  return 'Vence';
}

/** "Foto ilegible (Ana Pérez, 12/12/2026)": motivo, quién y cuándo. */
export function rejectionNote(review: Pick<CustomerReview, 'reason' | 'byName' | 'at'>): string {
  const who = [review.byName, review.at ? formatArgentinaDay(review.at) : null].filter(Boolean).join(', ');
  return who ? `${review.reason ?? 'sin motivo'} (${who})` : review.reason ?? 'sin motivo';
}

/** Celda compacta para el cliente (claves cortas: viajan muchas). */
export interface FitCell {
  s: CustomerFitStatus;
  /** `n`: quién lo rechazó, cuándo y por qué. */
  b: { t: string; s: DocumentState; v: string | null; n?: string }[];
  /** En revisión. `p`: ya se le presentó al cliente. Solo con control documental. */
  r?: { t: string; p: boolean }[];
  e: { t: string; s: DocumentState; v: string | null }[];
  /** Condición del equipo cuando no está operativo (`en reparacion`...): no se puede asignar aunque tenga los papeles. */
  o?: string;
}

/** `true` si la condición del equipo impide asignarlo. `null` (personas o sin dato) no lo impide. */
export function isNotOperative(condition: string | null): boolean {
  return condition !== null && condition !== 'operativo';
}

/**
 * Celda del recurso para el cliente. Un equipo no operativo queda en "No cumple" aunque tenga los papeles al día: es la
 * misma regla en la matriz, el widget del tablero y el simulador.
 */
export function toCell(fit: CustomerFit, condition: string | null = null): FitCell {
  const compact = (issue: FitIssue) => ({ t: issue.typeId, s: issue.state, v: issue.validityDay });
  const cell: FitCell = {
    s: fit.status,
    b: fit.blocking.map((issue) => {
      const note = issue.state === 'rechazado' && issue.review ? rejectionNote(issue.review) : null;
      return note ? { ...compact(issue), n: note } : compact(issue);
    }),
    e: fit.expiring.map(compact),
  };
  if (fit.review.length > 0) cell.r = fit.review.map((issue) => ({ t: issue.typeId, p: !issue.notPresented }));
  if (isNotOperative(condition)) {
    cell.s = 'blocked';
    cell.o = condition ?? undefined;
  }
  return cell;
}
