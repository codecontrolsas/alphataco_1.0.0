import { ResourceDocumentStatus } from '../../shared/components/dossier/ResourceDocumentStatus';
import { EmployeeDossierZip } from './EmployeeDossierZip';

/** Estado documental del empleado en la cabecera de su ficha: anillo, chip, conteo y descarga del legajo. */
export function EmployeeDocumentStatus({ employeeId, status }: { employeeId: string; status: string | null }) {
  return (
    <ResourceDocumentStatus
      kind="Persona"
      resourceId={employeeId}
      status={status}
      download={<EmployeeDossierZip employeeId={employeeId} />}
    />
  );
}
