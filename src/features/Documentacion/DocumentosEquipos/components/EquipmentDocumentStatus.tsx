import { ResourceDocumentStatus } from '../../shared/components/dossier/ResourceDocumentStatus';
import { EquipmentDossierZip } from './EquipmentDossierZip';

/** Estado documental del equipo en la cabecera de su ficha: anillo, chip, conteo y descarga del legajo. */
export function EquipmentDocumentStatus({ equipmentId, status }: { equipmentId: string; status: string | null }) {
  return (
    <ResourceDocumentStatus
      kind="Equipos"
      resourceId={equipmentId}
      status={status}
      download={<EquipmentDossierZip equipmentId={equipmentId} />}
    />
  );
}
