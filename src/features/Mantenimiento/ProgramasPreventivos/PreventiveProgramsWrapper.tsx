import { StateBlock } from '@/shared/components/common/StateBlock';
import PreventiveProgramsClient from './PreventiveProgramsClient';
import { fetchPreventiveProgramCatalogAction, fetchPreventiveProgramsAction } from './actions/preventiveProgramActions';

/** Programas preventivos. La superficie (tarjeta) la pone quien monta la sección. */
export default async function PreventiveProgramsWrapper() {
  const [programsResult, catalogResult] = await Promise.all([
    fetchPreventiveProgramsAction(),
    fetchPreventiveProgramCatalogAction(),
  ]);

  if (programsResult.forbidden || catalogResult.forbidden) {
    return (
      <StateBlock
        variant="noperm"
        title="Sin permiso para ver los programas preventivos"
        description="Pedile acceso a quien administre los permisos."
      />
    );
  }
  if (programsResult.error || catalogResult.error) {
    return (
      <StateBlock
        variant="error"
        title="No se pudieron cargar los programas preventivos"
        description="Recargá la página; si persiste, avisá al equipo de soporte."
      />
    );
  }

  return (
    <PreventiveProgramsClient
      programs={programsResult.programs}
      catalog={{ repairTypes: catalogResult.repairTypes, groups: catalogResult.groups }}
    />
  );
}
