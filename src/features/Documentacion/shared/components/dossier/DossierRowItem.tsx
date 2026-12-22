'use client';

import { useHydrated } from '@/shared/hooks/useHydrated';
import type { DossierRow } from '../../compliance/dossier';
import { DocumentExpiryCell, DocumentNameCell, DocumentRowActions, DocumentStatePill } from '../DocumentCells';
import { RequirementUpload } from '../RequirementUpload';

const TABS = {
  Persona: {
    parent: 'documentos-de-empleados',
    permanent: 'docs-empleados-permanentes',
    monthly: 'docs-empleados-mensuales',
  },
  Equipos: {
    parent: 'documentos-de-equipos',
    permanent: 'docs-equipos-permanentes',
    monthly: 'docs-equipos-mensuales',
  },
} as const;

interface DossierRowItemProps {
  kind: keyof typeof TABS;
  resourceId: string;
  row: DossierRow;
}

/** Un documento del legajo: nombre, estado, vencimiento y la acción que corresponde. */
export function DossierRowItem({ kind, resourceId, row }: DossierRowItemProps) {
  // Las acciones dependen de los permisos en caché del navegador: en el HTML del servidor no están.
  const hydrated = useHydrated();
  const tabs = TABS[kind];
  const listTab = row.monthly ? tabs.monthly : tabs.permanent;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-5 py-3 @2xl:grid-cols-[minmax(0,1fr)_7.25rem_8.75rem_8.5rem]">
      <DocumentNameCell
        name={row.name}
        // En los bloques todo es obligatorio: el rótulo solo aporta en "Otros documentos".
        mandatory={row.mandatory ? null : false}
        period={row.period}
        denyReason={row.denyReason}
        state={row.state}
        requestedBy={row.requestedBy}
        archived={row.notApplicable}
        replacedBy={row.replacedBy}
      />
      <div className="justify-self-end @2xl:justify-self-start">
        <DocumentStatePill state={row.state} archived={row.notApplicable} replaced={Boolean(row.replacedBy)} />
      </div>
      <div className="text-sm">
        <DocumentExpiryCell
          validity={row.validity}
          state={row.state}
          archived={row.notApplicable}
          missing={row.isMissing}
        />
      </div>
      <div className="min-h-9">
        {hydrated && (
          <DocumentRowActions
            documentId={row.id}
            documentName={row.name}
            state={row.state}
            archived={row.notApplicable}
            expiringSoon={row.expiringSoon}
            resource={kind}
            viewTab={listTab}
            upload={{
              tab: row.isPrivate ? tabs.parent : listTab,
              action: row.isPrivate ? 'upload_private' : 'update',
              render: (close) => (
                <RequirementUpload
                  kind={kind === 'Persona' ? 'employee' : 'vehicle'}
                  resourceId={resourceId}
                  documentTypeId={row.typeId}
                  period={row.period}
                  close={close}
                />
              ),
            }}
          />
        )}
      </div>
    </li>
  );
}
