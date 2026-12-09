'use client';

import { Badge } from '@/components/ui/badge';
import { MaintenanceStatusPill } from '@/features/Mantenimiento/shared/components/MaintenanceStatusPill';
import type { ManualRepair } from '@/features/Mantenimiento/shared/components/ManualRepairsInput';
import { User } from 'lucide-react';
import type { ReactNode } from 'react';
import type { CurrentUserForSupervisorCheck, PreventiveProgramOption } from '../../actions/queries.server';
import type { RequestType, ResourceOption, SelectedDeviation, SupervisorOption } from './types';

export interface StepConfirmProps {
  currentUser: CurrentUserForSupervisorCheck | undefined;
  driverFileNumber?: string | null;
  driverName?: string | null;
  engineHours: string;
  isCurrentUserSupervisor: boolean | null;
  isOtherEquipment: boolean;
  kilometer: string;
  manualRepairs: ManualRepair[];
  preventiveDescription: string;
  requestType: RequestType;
  selectedDeviations: SelectedDeviation[];
  selectedEquipment: ResourceOption | undefined;
  selectedPreventiveProgram: PreventiveProgramOption | undefined;
  selectedSupervisor: SupervisorOption | undefined;
}

/** Paso "Confirmar": resumen de lo que se va a crear antes de enviar. */
export function StepConfirm({
  currentUser,
  driverFileNumber,
  driverName,
  engineHours,
  isCurrentUserSupervisor,
  isOtherEquipment,
  kilometer,
  manualRepairs,
  preventiveDescription,
  requestType,
  selectedDeviations,
  selectedEquipment,
  selectedPreventiveProgram,
  selectedSupervisor,
}: StepConfirmProps) {
  // Determinar el supervisor para mostrar en el resumen
  const supervisorToShow = isCurrentUserSupervisor
    ? { fullName: currentUser?.fullname, email: currentUser?.email }
    : selectedSupervisor;

  const program = selectedPreventiveProgram;
  const programNames = program ? [...program.groupNames, ...program.looseTaskNames] : [];

  return (
    <div className="space-y-4">
      <dl className="divide-y rounded-lg border">
        <ConfirmRow label={isOtherEquipment ? 'Equipamiento' : 'Equipo'}>
          <p className="font-medium">{selectedEquipment?.label}</p>
          <p className="text-sm text-muted-foreground">
            {[selectedEquipment?.typeName, selectedEquipment?.subTypeName].filter(Boolean).join(' · ')}
          </p>
          {(!isOtherEquipment && kilometer) || engineHours ? (
            <p className="mt-1 text-sm tabular-nums">
              {[
                !isOtherEquipment && kilometer ? `${kilometer} km` : null,
                engineHours ? `${engineHours} hs de horómetro` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          ) : null}
          {driverName && (
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm">
              <User aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Chofer</span>
              {driverFileNumber && (
                <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{driverFileNumber}</span>
              )}
              <span className="font-medium">{driverName}</span>
            </p>
          )}
        </ConfirmRow>

        {requestType === 'preventive' ? (
          <ConfirmRow label="Preventivo">
            {program ? (
              <>
                <p className="font-medium">
                  {program.name}
                  <span className="ml-2 font-normal text-muted-foreground tabular-nums">
                    {program.taskCount === 1 ? '1 tarea' : `${program.taskCount} tareas`}
                  </span>
                </p>
                {programNames.length > 0 && (
                  <ul aria-label="Grupos y tareas" className="mt-2 flex flex-wrap gap-1.5">
                    {programNames.map((name) => (
                      <li key={name}>
                        <Badge variant="secondary" className="font-normal">
                          {name}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : null}
            {preventiveDescription.trim() && (
              <p className="mt-2 text-sm whitespace-pre-line text-muted-foreground">{preventiveDescription.trim()}</p>
            )}
          </ConfirmRow>
        ) : requestType === 'manual' ? (
          /* Carga manual: lo que se confirma son las reparaciones escritas a mano */
          <ConfirmRow label={manualRepairs.length === 1 ? '1 reparación' : `${manualRepairs.length} reparaciones`}>
            <ul className="space-y-2">
              {manualRepairs.map((repair) => (
                <li key={repair.localId} className="text-sm">
                  <span className="font-medium">{repair.freeText}</span>
                  {repair.images.length > 0 && (
                    <Badge variant="secondary" className="ml-2 text-xs">
                      {repair.images.length} {repair.images.length === 1 ? 'foto' : 'fotos'}
                    </Badge>
                  )}
                  {repair.description.trim() && (
                    <p className="mt-0.5 text-muted-foreground">{repair.description.trim()}</p>
                  )}
                </li>
              ))}
            </ul>
          </ConfirmRow>
        ) : (
          <ConfirmRow label={selectedDeviations.length === 1 ? '1 desvío' : `${selectedDeviations.length} desvíos`}>
            <ul className="space-y-2">
              {selectedDeviations.map((d) => (
                <li key={d.itemId} className="text-sm">
                  <span className="font-medium">{d.itemLabel}</span>
                  {d.isCritical && (
                    <Badge variant="destructive" className="ml-2 text-xs">
                      Crítico
                    </Badge>
                  )}
                  {d.comment && <p className="mt-0.5 text-muted-foreground">{d.comment}</p>}
                </li>
              ))}
            </ul>
          </ConfirmRow>
        )}

        <ConfirmRow label="Supervisor">
          <p className="font-medium">
            {supervisorToShow?.fullName}
            {isCurrentUserSupervisor && <span className="ml-2 font-normal text-muted-foreground">(vos)</span>}
          </p>
          <p className="text-sm text-muted-foreground">{supervisorToShow?.email}</p>
        </ConfirmRow>

        {/* Estado inicial según el flujo: sin N° de orden, que se asigna recién al ingresar a taller */}
        <ConfirmRow label="Queda en">
          {isCurrentUserSupervisor ? (
            <MaintenanceStatusPill entity="order" status="pending_scheduling" />
          ) : (
            <MaintenanceStatusPill entity="request" status="pending_approval" />
          )}
          <p className="mt-1.5 text-sm text-muted-foreground text-pretty">
            {isCurrentUserSupervisor
              ? 'Pedido aprobado. El taller le asigna fecha en Gestión → Taller.'
              : 'Solicitud para el supervisor elegido, en Gestión → Supervisión → Por validar.'}
          </p>
        </ConfirmRow>
      </dl>
    </div>
  );
}

function ConfirmRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-4 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}
