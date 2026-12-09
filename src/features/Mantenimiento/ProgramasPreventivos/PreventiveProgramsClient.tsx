'use client';

import { usePermissions } from '@/features/Permissions/hooks/usePermissions';
import { CatalogCreateButton, CatalogFormSheet, useCatalogSheet } from '@/shared/components/common/CatalogFormSheet';
import PreventiveProgramForm from './PreventiveProgramForm';
import PreventiveProgramsTable from './PreventiveProgramsTable';
import type { PreventiveProgramCatalog, PreventiveProgramRow } from './actions/preventiveProgramActions';

interface PreventiveProgramsClientProps {
  programs: PreventiveProgramRow[];
  catalog: Pick<PreventiveProgramCatalog, 'repairTypes' | 'groups'>;
}

/** Programas preventivos: tabla a ancho completo; alta y edición en un Sheet. */
export default function PreventiveProgramsClient({ programs, catalog }: PreventiveProgramsClientProps) {
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission('configuracion', 'preventive_programs', 'create');
  const canUpdate = hasPermission('configuracion', 'preventive_programs', 'update');
  const sheet = useCatalogSheet<PreventiveProgramRow>({ canCreate, canUpdate });

  return (
    <>
      <PreventiveProgramsTable
        programs={programs}
        catalog={catalog}
        onEdit={sheet.openEdit}
        canEdit={canUpdate}
        toolbarActions={<CatalogCreateButton sheet={sheet} label="Nuevo programa" />}
      />
      <CatalogFormSheet
        sheet={sheet}
        getKey={(program) => program.id}
        title={{ create: 'Nuevo programa preventivo', edit: 'Editar programa preventivo' }}
        size="lg"
      >
        {({ item, close }) => <PreventiveProgramForm program={item} catalog={catalog} onDone={close} />}
      </CatalogFormSheet>
    </>
  );
}
