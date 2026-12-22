import 'server-only';

import { cache } from 'react';
import { DocumentListAccessError, assertDocumentListAccess } from '../../../lists-shared/document-list-server';
import type { DocumentListTab } from '../../../lists-shared/document-list-types';
import { arCurrentPeriod, normalizePeriod } from '../dates';
import type { DossierRow } from '../dossier';
import { loadDocumentEntries, type DocumentEntry } from './document-entries.server';

export type DossierKind = 'Persona' | 'Equipos';

const LIST_TABS: Record<DossierKind, Record<'permanent' | 'monthly', DocumentListTab>> = {
  Persona: { permanent: 'docs-empleados-permanentes', monthly: 'docs-empleados-mensuales' },
  Equipos: { permanent: 'docs-equipos-permanentes', monthly: 'docs-equipos-mensuales' },
};

export interface ResourceDossier {
  rows: DossierRow[];
  /** Falta el permiso de alguna lista o de los tipos privados: el conteo puede no ser el de todo el legajo. */
  partial: boolean;
  /** Hay archivos para armar el .zip del legajo. */
  hasFiles: boolean;
}

function toRow(entry: DocumentEntry): DossierRow {
  return {
    id: entry.rowId,
    typeId: entry.typeId,
    name: entry.typeName,
    category: entry.category,
    monthly: entry.type.monthly,
    isPrivate: entry.type.isPrivate,
    mandatory: entry.type.mandatory,
    state: entry.state,
    isMissing: entry.isMissing,
    expiringSoon: entry.expiringSoon,
    notApplicable: entry.notApplicable,
    period: entry.period,
    validity: entry.extra?.validityDate?.toISOString() ?? null,
    denyReason: entry.extra?.denyReason ?? null,
    requestedBy: entry.requestedBy,
    replacedBy: entry.replacedBy,
  };
}

/** Entradas de una lista, o `null` si el usuario no tiene su permiso `view`. */
async function loadList(kind: DossierKind, resourceId: string, monthly: boolean) {
  try {
    const { companyId, canViewPrivate } = await assertDocumentListAccess(
      LIST_TABS[kind][monthly ? 'monthly' : 'permanent']
    );
    const { entries } = await loadDocumentEntries(companyId, kind, monthly, canViewPrivate, resourceId);
    return { entries, canViewPrivate };
  } catch (error) {
    if (error instanceof DocumentListAccessError) return null;
    throw error;
  }
}

/**
 * Legajo de UN recurso: permanentes más mensuales del período corriente (los de períodos anteriores son
 * historial y quedan en la vista Mensuales). Una vez por request: lo comparten la cabecera, la vista por
 * bloques y el gemelo. Sin permiso para ninguna de las dos listas lanza `DocumentListAccessError`.
 */
export const loadResourceDossier = cache(async (kind: DossierKind, resourceId: string): Promise<ResourceDossier> => {
  const [permanent, monthly] = await Promise.all([loadList(kind, resourceId, false), loadList(kind, resourceId, true)]);
  if (!permanent && !monthly) throw new DocumentListAccessError();

  const period = arCurrentPeriod();
  const entries = [
    ...(permanent?.entries ?? []),
    ...(monthly?.entries ?? []).filter((e) => e.notApplicable || normalizePeriod(e.period) === period),
  ];
  return {
    rows: entries.map(toRow),
    partial: !permanent || !monthly || !permanent.canViewPrivate,
    hasFiles: (permanent?.entries ?? []).some((e) => !e.isMissing && !e.notApplicable && Boolean(e.doc?.path)),
  };
});
