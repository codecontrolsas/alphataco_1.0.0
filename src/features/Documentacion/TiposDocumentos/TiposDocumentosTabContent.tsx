import { Suspense } from 'react';

import { PermissionGuardServer } from '@/features/Permissions/components/PermissionGuardServer';
import { ViewManagerServer } from '@/features/TabsManager/ViewManagerServer';
import { type ViewDefinition } from '@/features/TabsManager/types';
import { document_applies } from '@/generated/prisma/enums';
import type { DataTableSearchParams } from '@/shared/components/common/DataTable/types';

import HseSettingsTabContent from '@/features/Hse/Settings/SettingsTabContent';
import { HseSettingsSkeleton } from '@/features/Hse/Settings/fallback/HseSettingsSkeleton';

import { DocumentControlSettings } from '@/features/Documentacion/ControlDocumental/components/DocumentControlSettings';
import { DocumentControlSkeleton } from '@/features/Documentacion/ControlDocumental/components/DocumentControlSkeleton';

import { EmpresaList } from './EmpresaList/EmpresaList';
import { EquiposList } from './EquiposList/EquiposList';
import { PersonasList } from './PersonasList/PersonasList';
import { _CreateDocumentTypeButton } from './components/_CreateDocumentTypeButton';
import { TiposDocumentosSkeleton } from './fallback/TiposDocumentosSkeleton';

// ============================================
// TIPOS
// ============================================

interface TiposDocumentosTabContentProps {
  searchParams: DataTableSearchParams;
  showOnlyPersonas?: boolean;
  showOnlyEquipos?: boolean;
  showOnlyEmpresa?: boolean;
  permissions: Record<string, boolean>;
}

// ============================================
// COMPONENTE
// ============================================

export default async function TiposDocumentosTabContent({
  searchParams,
  showOnlyPersonas = false,
  showOnlyEquipos = false,
  showOnlyEmpresa = false,
  permissions,
}: TiposDocumentosTabContentProps) {
  const allTabs: ViewDefinition<'configuracion' | 'hse'>[] = [];

  if (!showOnlyEquipos && !showOnlyEmpresa) {
    allTabs.push({
      value: 'Personas',
      label: 'Personal',
      description: 'Tipos de documento que se exigen al personal',
      moduleSlug: 'configuracion' as const,
      tabSlug: 'tipos-docs-personas' as const,
      content: (
        <Suspense fallback={<TiposDocumentosSkeleton />}>
          <PersonasList searchParams={searchParams} permissionsMap={permissions} />
        </Suspense>
      ),
    });
  }

  if (!showOnlyPersonas && !showOnlyEmpresa) {
    allTabs.push({
      value: 'Equipos',
      label: 'Equipos',
      description: 'Tipos de documento que se exigen a los equipos',
      moduleSlug: 'configuracion' as const,
      tabSlug: 'tipos-docs-equipos' as const,
      content: (
        <Suspense fallback={<TiposDocumentosSkeleton />}>
          <EquiposList searchParams={searchParams} permissionsMap={permissions} />
        </Suspense>
      ),
    });
  }

  if (!showOnlyPersonas && !showOnlyEquipos) {
    allTabs.push({
      value: 'Empresa',
      label: 'Empresa',
      description: 'Tipos de documento de la empresa',
      moduleSlug: 'configuracion' as const,
      tabSlug: 'tipos-docs-empresa' as const,
      content: (
        <Suspense fallback={<TiposDocumentosSkeleton />}>
          <EmpresaList searchParams={searchParams} />
        </Suspense>
      ),
    });
  }

  // Tipos de documento de HSE (norma, procedimiento, instructivo…): antes vivían en HSE → Configuración.
  // Se ve con el permiso del propio módulo HSE, no con el de Configuración.
  if (!showOnlyPersonas && !showOnlyEquipos && !showOnlyEmpresa) {
    allTabs.push({
      value: 'HSE',
      label: 'HSE',
      description: 'Tipos de documento de HSE: normas, procedimientos e instructivos',
      moduleSlug: 'hse' as const,
      tabSlug: 'configuracion-hse' as const,
      content: (
        <Suspense fallback={<HseSettingsSkeleton />}>
          <HseSettingsTabContent permissions={permissions} />
        </Suspense>
      ),
    });
  }

  // Solo con el módulo `control_documental` habilitado en el plan: sin él la pestaña no existe en los permisos.
  if (!showOnlyPersonas && !showOnlyEquipos && !showOnlyEmpresa) {
    allTabs.push({
      value: 'Control',
      label: 'Control documental',
      description: 'Si los documentos se aprueban por cliente o alcanza con que estén vigentes',
      moduleSlug: 'configuracion' as const,
      tabSlug: 'control-documental' as const,
      content: (
        <Suspense fallback={<DocumentControlSkeleton />}>
          <DocumentControlSettings />
        </Suspense>
      ),
    });
  }

  const defaultTab = showOnlyPersonas
    ? 'Personas'
    : showOnlyEquipos
      ? 'Equipos'
      : showOnlyEmpresa
        ? 'Empresa'
        : 'Personas';

  // El alta arranca con «Aplica a» de la pestaña en la que se está (ticket 921).
  const currentTab = searchParams.subtab ?? defaultTab;
  const defaultApplies =
    currentTab === 'Equipos'
      ? document_applies.Equipos
      : currentTab === 'Empresa'
        ? document_applies.Empresa
        : document_applies.Persona;

  return (
    <ViewManagerServer
      paramName="subtab"
      searchParams={searchParams}
      defaultView={defaultTab}
      preserveParams={['tab']}
      layout="tabs"
      ariaLabel="Tipos de documento"
      permissions={permissions}
      actions={
        // La pestaña HSE trae su propio «Nuevo tipo»: el botón de abajo crea tipos de personal, equipos y empresa.
        // Control documental no crea tipos.
        searchParams.subtab === 'HSE' || searchParams.subtab === 'Control' ? undefined : (
          <PermissionGuardServer module="configuracion" tab="documentos" action="create">
            <_CreateDocumentTypeButton key={defaultApplies} defaultApplies={defaultApplies} />
          </PermissionGuardServer>
        )
      }
      views={allTabs}
    />
  );
}
