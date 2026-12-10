'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { Check, ChevronsUpDown, Network, User } from 'lucide-react';
import type { CurrentUserForSupervisorCheck } from '../../actions/queries.server';
import type { SupervisorOption } from './types';

export interface StepSupervisorProps {
  currentUser: CurrentUserForSupervisorCheck | undefined;
  isCurrentUserSupervisor: boolean | null;
  isLoadingCurrentUser: boolean;
  isLoadingSupervisors: boolean;
  /** La carga de supervisores falló: se avisa y se ofrece reintentar en vez de mostrar una lista vacía. */
  hasSupervisorsError?: boolean;
  refetchSupervisors?: () => void;
  selectedSupervisor: SupervisorOption | undefined;
  selectedSupervisorId: string;
  setIsCurrentUserSupervisor: (value: boolean | null) => void;
  setSelectedSupervisorId: (value: string) => void;
  setSupervisorOpen: (value: boolean) => void;
  skipSupervisorQuestion: boolean;
  /** El pedido es para un equipamiento: ajusta los textos que nombran al recurso. */
  isOtherEquipment?: boolean;
  supervisorOpen: boolean;
  supervisors: SupervisorOption[];
}

/** Paso "Supervisor": el usuario declara si es supervisor o elige al de turno. */
export function StepSupervisor({
  currentUser,
  isCurrentUserSupervisor,
  isLoadingCurrentUser,
  isLoadingSupervisors,
  hasSupervisorsError = false,
  refetchSupervisors,
  selectedSupervisor,
  selectedSupervisorId,
  setIsCurrentUserSupervisor,
  setSelectedSupervisorId,
  setSupervisorOpen,
  skipSupervisorQuestion,
  isOtherEquipment = false,
  supervisorOpen,
  supervisors,
}: StepSupervisorProps) {
  return (
    <div className="space-y-4">
      {/* Pregunta inicial: ¿lo supervisa quien carga? (se omite con skipSupervisorQuestion) */}
      {isLoadingCurrentUser ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        <>
          {!skipSupervisorQuestion && (
            <div className="space-y-3">
              <Label id="is-supervisor-label" className="sr-only">
                ¿Quién supervisa el pedido?
              </Label>
              <p className="text-sm text-muted-foreground text-pretty">
                Si lo supervisás vos, el pedido se crea aprobado. Si no, lo aprueba el supervisor que elijas.
              </p>
              <div role="group" aria-labelledby="is-supervisor-label" className="flex flex-col gap-3 pt-1 sm:flex-row">
                <Button
                  type="button"
                  variant={isCurrentUserSupervisor === true ? 'default' : 'outline'}
                  aria-pressed={isCurrentUserSupervisor === true}
                  className="h-12 flex-1 text-base"
                  onClick={() => {
                    setIsCurrentUserSupervisor(true);
                    setSelectedSupervisorId('');
                  }}
                >
                  <Check aria-hidden="true" className="mr-2 h-4 w-4" />
                  Lo superviso yo
                </Button>
                <Button
                  type="button"
                  variant={isCurrentUserSupervisor === false ? 'default' : 'outline'}
                  aria-pressed={isCurrentUserSupervisor === false}
                  className="h-12 flex-1 text-base"
                  onClick={() => {
                    setIsCurrentUserSupervisor(false);
                  }}
                >
                  <User aria-hidden="true" className="mr-2 h-4 w-4" />
                  Elegir supervisor
                </Button>
              </div>
            </div>
          )}

          {skipSupervisorQuestion && (
            <div className="space-y-3">
              <Label className="text-base font-medium">Supervisor</Label>
            </div>
          )}

          {/* Si ES supervisor: mostrar información del usuario actual */}
          {isCurrentUserSupervisor === true && currentUser && (
            <Card className="border-ok/30 bg-ok-subtle text-ok-subtle-foreground">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-ok/15">
                    <User aria-hidden="true" className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-medium">{currentUser.fullname}</p>
                    <p className="text-sm opacity-80">{currentUser.email}</p>
                    <Badge variant="success" className="mt-1">
                      Supervisor del pedido
                    </Badge>
                  </div>
                </div>
                <p className="mt-3 text-sm">El pedido se crea aprobado y va directo al taller.</p>
              </CardContent>
            </Card>
          )}

          {/* Si NO es supervisor: mostrar selector */}
          {isCurrentUserSupervisor === false && (
            <div className="space-y-3 pt-2">
              <Label>Supervisor de turno</Label>
              <div className="rounded-lg border border-info/30 bg-info-subtle p-3">
                <p className="text-sm text-info-subtle-foreground">
                  Le llega al supervisor para aprobar. Aprobado, va al taller.
                </p>
              </div>

              {!isLoadingSupervisors && !hasSupervisorsError && supervisors.length > 0 && (
                <OrgChartNote level={supervisors[0]?.orgChartLevel ?? null} />
              )}

              {isLoadingSupervisors ? (
                <Skeleton className="h-12 w-full" />
              ) : hasSupervisorsError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-danger-subtle p-3 text-sm text-danger-subtle-foreground"
                >
                  No se pudo cargar la lista de supervisores.
                  {refetchSupervisors && (
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="ml-1 h-auto p-0 text-sm"
                      onClick={refetchSupervisors}
                    >
                      Reintentar
                    </Button>
                  )}
                </div>
              ) : supervisors.length === 0 ? (
                <div role="status" className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
                  No hay supervisores configurados para la empresa de este {isOtherEquipment ? 'equipamiento' : 'equipo'}. Avisá a tu responsable.
                </div>
              ) : (
                <Popover open={supervisorOpen} onOpenChange={setSupervisorOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      role="combobox"
                      aria-expanded={supervisorOpen}
                      className="h-12 w-full justify-between text-base"
                    >
                      {selectedSupervisor ? selectedSupervisor.fullName : 'Selecciona un supervisor'}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                    <Command>
                      <CommandInput placeholder="Buscar supervisor..." />
                      <CommandList>
                        <CommandEmpty>No se encontró supervisor</CommandEmpty>
                        <CommandGroup>
                          {supervisors.map((supervisor) => (
                            <CommandItem
                              key={supervisor.id}
                              className={cn('min-h-12', !supervisor.isAvailable && 'opacity-50')}
                              value={supervisor.fullName}
                              disabled={!supervisor.isAvailable}
                              onSelect={() => {
                                if (!supervisor.isAvailable) return;
                                setSelectedSupervisorId(supervisor.id);
                                setSupervisorOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  'mr-2 h-4 w-4',
                                  supervisor.id === selectedSupervisorId ? 'opacity-100' : 'opacity-0'
                                )}
                              />
                              <div className="flex flex-col">
                                <div className="flex items-center gap-2">
                                  <span>{supervisor.fullName}</span>
                                  {!supervisor.hasLinkedEmployee && (
                                    <Badge variant="outline" className="text-xs">
                                      Sin empleado vinculado
                                    </Badge>
                                  )}
                                  {supervisor.hasLinkedEmployee && !supervisor.hasActiveDiagram && (
                                    <Badge variant="warning" className="text-xs">
                                      Sin diagrama activo
                                    </Badge>
                                  )}
                                </div>
                                <span className="text-sm text-muted-foreground">{supervisor.email}</span>
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              )}

              {selectedSupervisor && (
                <Card className="mt-4">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <User className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">{selectedSupervisor.fullName}</p>
                        <p className="text-sm text-muted-foreground">{selectedSupervisor.email}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Explica de dónde sale la lista: la rama del organigrama del que pide, o todos los supervisores. */
function OrgChartNote({ level }: { level: number | null }) {
  if (level === null) return null;
  return (
    <p className="flex items-start gap-2 text-sm text-muted-foreground text-pretty">
      <Network aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      {level === 1
        ? 'Tu jefe inmediato según el organigrama.'
        : level === 2
          ? 'Tu jefe inmediato no está disponible: la solicitud sube al siguiente jefe del organigrama.'
          : `Tus jefes inmediatos no están disponibles: la solicitud sube ${level - 1} niveles en el organigrama.`}
    </p>
  );
}
