import { Logger } from '@/lib/logger';
import type { ReactNode } from 'react';
import { DocumentListAccessError } from '../../../lists-shared/document-list-server';
import { loadResourceDossier, type DossierKind, type ResourceDossier } from '../../compliance/server/dossier.server';
import { summarizeDocumentRows } from '../../compliance/summary';
import { DocumentStatusChip } from '../DocumentStatusChip';

const logger = new Logger('features/Documentacion/ResourceDocumentStatus');

interface ResourceDocumentStatusProps {
  kind: DossierKind;
  resourceId: string;
  status: string | null;
  /** Botón de descarga del legajo; solo se muestra si hay archivos. */
  download: ReactNode;
}

/**
 * Estado documental en la cabecera de la ficha. Usa las MISMAS filas (y la misma caché por request) que la
 * vista por bloques, así que no agrega consultas. Sin permiso para las listas se queda solo con el estado
 * guardado; si la carga falla, también (nunca "0 de 0").
 */
export async function ResourceDocumentStatus({ kind, resourceId, status, download }: ResourceDocumentStatusProps) {
  let dossier: ResourceDossier | null = null;
  try {
    dossier = await loadResourceDossier(kind, resourceId);
  } catch (error) {
    if (!(error instanceof DocumentListAccessError)) {
      logger.warn('No se pudo cargar el estado documental', { data: { error, kind, resourceId } });
    }
  }

  return (
    <>
      <DocumentStatusChip
        status={status}
        summary={dossier ? summarizeDocumentRows(dossier.rows) : null}
        partial={dossier?.partial}
      />
      {dossier?.hasFiles && download}
    </>
  );
}
