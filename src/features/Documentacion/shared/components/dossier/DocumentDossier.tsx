import { StateBlock } from '@/shared/components/common/StateBlock';
import { DocumentListAccessError } from '../../../lists-shared/document-list-server';
import { loadResourceDossier, type DossierKind, type ResourceDossier } from '../../compliance/server/dossier.server';
import { _DocumentDossierView } from './_DocumentDossierView';

/** Legajo del recurso por bloques (identidad, seguros, habilitaciones…), con su completitud. */
export async function DocumentDossier({ kind, resourceId }: { kind: DossierKind; resourceId: string }) {
  let dossier: ResourceDossier;
  try {
    dossier = await loadResourceDossier(kind, resourceId);
  } catch (error) {
    if (!(error instanceof DocumentListAccessError)) throw error;
    return (
      <div className="bg-card rounded-xl border">
        <StateBlock variant="noperm" title="Sin acceso" description="No tenés permiso para ver estos documentos." />
      </div>
    );
  }
  return <_DocumentDossierView kind={kind} resourceId={resourceId} rows={dossier.rows} partial={dossier.partial} />;
}
