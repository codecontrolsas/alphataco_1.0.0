import { EXPIRING_SOON_DAYS } from '@/features/Documentacion/shared/lib/document-expiry';
import { typeAppliesTo } from './applicability';
import { daysUntil, normalizePeriod } from './dates';
import { aggregateStatus } from './status';
import type {
  ComplianceDoc,
  ComplianceResource,
  ComplianceType,
  DocumentState,
  EvaluateOptions,
  EvaluatedRequirement,
  ReplacedRequirement,
  ReplacementCover,
  ResourceEvaluation,
} from './types';

/** Sólo cuenta como documento una fila con archivo (una fila vacía legacy se ignora). */
function hasFile(doc: ComplianceDoc): boolean {
  return typeof doc.path === 'string' && doc.path.trim() !== '';
}

function isRejected(doc: ComplianceDoc): boolean {
  return doc.storedState === 'rechazado';
}

function newestFirst(a: ComplianceDoc, b: ComplianceDoc): number {
  const diff = b.createdAt.getTime() - a.createdAt.getTime();
  if (diff !== 0) return diff;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Documento relevante de un tipo: entre los candidatos (si es mensual, sólo los del período
 * corriente), el más nuevo no rechazado; si todos están rechazados, el rechazado más nuevo.
 */
function pickRelevantDoc(type: ComplianceType, docs: readonly ComplianceDoc[], period: string): ComplianceDoc | null {
  const candidates = docs.filter((d) => (type.monthly ? normalizePeriod(d.period) === period : true)).sort(newestFirst);
  return candidates.find((d) => !isRejected(d)) ?? candidates[0] ?? null;
}

/** Estado derivado de un documento (o `faltante` si no hay). Lo reusan las listas para documentos de otros períodos. */
export function deriveState(type: ComplianceType, doc: ComplianceDoc | null, today: string): DocumentState {
  if (!doc) return 'faltante';
  if (isRejected(doc)) return 'rechazado';
  if ((type.hasExpiry && doc.validityDay !== null && doc.validityDay < today) || doc.storedState === 'vencido') {
    return 'vencido';
  }
  // El día del vencimiento todavía vale. 'pendiente' con archivo (legacy) se lee como presentado.
  return doc.storedState === 'aprobado' ? 'aprobado' : 'presentado';
}

/** Al día: aprobado y vigente. En revisión todavía no alcanza (con control documental falta que lo aprueben). */
function isValidState(state: DocumentState): boolean {
  return state === 'aprobado';
}

function isExpiringSoon(state: DocumentState, daysToExpiry: number | null): boolean {
  return (state === 'presentado' || state === 'aprobado') && daysToExpiry !== null && daysToExpiry >= 0 && daysToExpiry <= EXPIRING_SOON_DAYS;
}

function daysToExpiryOf(type: ComplianceType, doc: ComplianceDoc | null, today: string): number | null {
  return doc && type.hasExpiry && doc.validityDay ? daysUntil(doc.validityDay, today) : null;
}

/**
 * Documento vigente que reemplaza a `type` (`null` si no hay). Alcanza con que esté cargado y en vigor, aunque su tipo
 * sea opcional. Con varios, el que vence más tarde. No encadena: sólo cuentan los reemplazos directos.
 */
function findCover(
  type: ComplianceType,
  typesById: ReadonlyMap<string, ComplianceType>,
  docsByType: ReadonlyMap<string, readonly ComplianceDoc[]>,
  { today, period }: EvaluateOptions
): (ReplacementCover & { daysToExpiry: number | null }) | null {
  let best: (ReplacementCover & { daysToExpiry: number | null }) | null = null;
  for (const id of type.replacedByTypeIds) {
    const candidate = typesById.get(id);
    if (!candidate || !candidate.isActive || candidate.id === type.id) continue;
    const doc = pickRelevantDoc(candidate, docsByType.get(id) ?? [], period);
    const state = deriveState(candidate, doc, today);
    if (!doc || !isValidState(state)) continue;
    const daysToExpiry = daysToExpiryOf(candidate, doc, today);
    if (best && (best.daysToExpiry ?? Infinity) >= (daysToExpiry ?? Infinity)) continue;
    best = { typeId: id, doc, expiringSoon: isExpiringSoon(state, daysToExpiry), daysToExpiry };
  }
  return best;
}

/**
 * Evalúa un recurso contra los tipos y sus documentos (ya filtrados por recurso).
 * Sólo los obligatorios entran al status; un no obligatorio sólo genera fila si hay documento.
 * Un tipo sin documento vigente pero con un reemplazo en vigor (`replacedByTypeIds`) no se pide: sale de
 * `requirements` y queda en `replaced`.
 */
export function evaluateResource(
  resource: ComplianceResource,
  types: readonly ComplianceType[],
  docs: readonly ComplianceDoc[],
  options: EvaluateOptions
): ResourceEvaluation {
  const { today, period } = options;
  const withFile = docs.filter(hasFile);

  const docsByType = new Map<string, ComplianceDoc[]>();
  for (const doc of withFile) {
    const list = docsByType.get(doc.typeId);
    if (list) list.push(doc);
    else docsByType.set(doc.typeId, [doc]);
  }

  const requirements: EvaluatedRequirement[] = [];
  const replaced: ReplacedRequirement[] = [];
  const applicableTypeIds = new Set<string>();
  const typesById = new Map(types.map((type) => [type.id, type]));

  for (const type of types) {
    if (!typeAppliesTo(type, resource)) continue;
    applicableTypeIds.add(type.id);

    const doc = pickRelevantDoc(type, docsByType.get(type.id) ?? [], period);
    if (!doc && !type.mandatory) continue;

    const state = deriveState(type, doc, today);
    const cover = findCover(type, typesById, docsByType, options);
    if (cover && !isValidState(state)) {
      const by = { typeId: cover.typeId, doc: cover.doc, expiringSoon: cover.expiringSoon };
      replaced.push({ typeId: type.id, required: type.mandatory, state, doc, by });
      continue;
    }

    // Vigente y con un reemplazo que vence después: su vencimiento no pide ninguna acción, así que no se avisa.
    const ownDays = daysToExpiryOf(type, doc, today);
    const outlasted = cover !== null && ownDays !== null && (cover.daysToExpiry ?? Infinity) > ownDays;
    const daysToExpiry = outlasted ? null : ownDays;
    const expiringSoon = isExpiringSoon(state, daysToExpiry);

    requirements.push({ typeId: type.id, required: type.mandatory, state, doc, expiringSoon, daysToExpiry });
  }

  // "Ya no aplica": documentos con archivo cuyo tipo hoy no aplica (o no existe en el dataset).
  const notApplicable = withFile.filter((d) => !applicableTypeIds.has(d.typeId)).sort(newestFirst);

  const mandatory = requirements.filter((r) => r.required);
  const replacedMandatory = replaced.filter((r) => r.required).length;
  const mandatoryTotal = mandatory.length + replacedMandatory;
  const mandatoryOk = mandatory.filter((r) => r.state === 'aprobado').length + replacedMandatory;
  const inReview = mandatory.filter((r) => r.state === 'presentado').length;
  const missingOrRejected = mandatory.filter((r) => r.state === 'faltante' || r.state === 'rechazado').length;
  const expired = mandatory.filter((r) => r.state === 'vencido').length;

  return {
    requirements,
    replaced,
    notApplicable,
    status: aggregateStatus({ mandatoryTotal, missingOrRejected, inReview, expired }),
    mandatoryTotal,
    mandatoryOk,
  };
}
