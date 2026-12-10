'use client';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { Check, ClipboardList, Info, Layers, PencilLine, Wrench } from 'lucide-react';
import type { ChecklistTemplatesForEquipment, PreventiveProgramOption } from '../../actions/queries.server';
import { RequestTypeCard } from './SelectableCard';
import type { RequestType } from './types';

export interface StepRequestTypeProps {
  handleChangeRequestType: (type: RequestType) => void;
  handleSelectTemplate: (templateId: string) => void;
  isLoadingTemplates: boolean;
  isOtherEquipment: boolean;
  preventiveDescription: string;
  requestType: RequestType;
  selectedPreventiveProgramId: string;
  selectedTemplateId: string;
  setPreventiveDescription: (value: string) => void;
  setSelectedPreventiveProgramId: (value: string) => void;
  preventivePrograms: PreventiveProgramOption[];
  isLoadingPreventivePrograms: boolean;
  hasPreventiveProgramsError: boolean;
  refetchPreventivePrograms?: () => void;
  templates: ChecklistTemplatesForEquipment | undefined;
  templatesError: Error | null;
  /** Reintenta la carga de los checklists (opcional: sin él el error se informa sin botón). */
  refetchTemplates?: () => void;
  visibleRequestTypes: RequestType[];
}

/** Paso "Tipo": checklist, mantenimiento preventivo o carga manual. */
export function StepRequestType({
  handleChangeRequestType,
  handleSelectTemplate,
  isLoadingTemplates,
  isOtherEquipment,
  preventiveDescription,
  requestType,
  selectedPreventiveProgramId,
  selectedTemplateId,
  setPreventiveDescription,
  setSelectedPreventiveProgramId,
  preventivePrograms,
  isLoadingPreventivePrograms,
  hasPreventiveProgramsError,
  refetchPreventivePrograms,
  templates,
  templatesError,
  refetchTemplates,
  visibleRequestTypes,
}: StepRequestTypeProps) {
  return (
    <div className="space-y-4">
      <div>
        <Label id="request-type-label" className="sr-only">
          Tipo de pedido
        </Label>
        <div role="radiogroup" aria-labelledby="request-type-label" className="grid gap-3">
          <RequestTypeCard
            type="checklist"
            order={visibleRequestTypes}
            icon={ClipboardList}
            title="Checklist"
            description="Desde desvíos de inspección"
            selected={requestType === 'checklist'}
            onSelect={handleChangeRequestType}
            disabledReason={isOtherEquipment ? 'Los equipamientos no tienen checklists.' : undefined}
          />
          {/* Daily 9/12: los programas preventivos también se piden para equipamientos */}
          <RequestTypeCard
            type="preventive"
            order={visibleRequestTypes}
            icon={Wrench}
            title="Preventivo"
            description="Un programa armado con tareas y grupos de Reparaciones"
            selected={requestType === 'preventive'}
            onSelect={handleChangeRequestType}
          />
          <RequestTypeCard
            type="manual"
            order={visibleRequestTypes}
            icon={PencilLine}
            title="Correctivo manual"
            description="Reparaciones cargadas a mano, sin checklist"
            selected={requestType === 'manual'}
            onSelect={handleChangeRequestType}
          />
        </div>
      </div>

      <Separator />

      {requestType === 'checklist' ? (
        <div className="space-y-4">
          <Label>Checklist base</Label>
          {isLoadingTemplates ? (
            <div className="space-y-2">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : templatesError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/30 bg-danger-subtle p-4 text-sm text-danger-subtle-foreground"
            >
              No se pudieron cargar los checklists.
              {refetchTemplates && (
                <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={refetchTemplates}>
                  Reintentar
                </Button>
              )}
            </div>
          ) : templates && templates.length > 0 ? (
            <div className="space-y-2">
              {templates.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  aria-pressed={selectedTemplateId === template.id}
                  onClick={() => handleSelectTemplate(template.id)}
                  className={cn(
                    'flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border bg-card p-4 text-left outline-none transition-all hover:border-primary/50',
                    'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
                    selectedTemplateId === template.id && 'border-primary bg-primary/5'
                  )}
                >
                  <span>
                    <span className="block font-medium">{template.name}</span>
                    <span className="block text-sm text-muted-foreground tabular-nums">
                      {template.checklist_template_sections?.length || 0} secciones
                    </span>
                  </span>
                  {selectedTemplateId === template.id && (
                    <Check aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
                  )}
                </button>
              ))}
            </div>
          ) : (
            <div role="status" className="rounded-lg bg-muted p-4 text-center text-sm">
              No hay checklists configurados para este tipo de equipo. Podés usar Carga Manual.
            </div>
          )}
        </div>
      ) : requestType === 'preventive' ? (
        <div className="space-y-4">
          <Label id="preventive-program-label">Programa preventivo</Label>
          <PreventiveProgramList
            programs={preventivePrograms}
            isLoading={isLoadingPreventivePrograms}
            hasError={hasPreventiveProgramsError}
            onRetry={refetchPreventivePrograms}
            selectedId={selectedPreventiveProgramId}
            onSelect={setSelectedPreventiveProgramId}
            isOtherEquipment={isOtherEquipment}
          />

          <div className="space-y-2 pt-2">
            <Label htmlFor="preventive-description">Descripción (opcional)</Label>
            <Textarea
              id="preventive-description"
              placeholder={
                isOtherEquipment
                  ? 'Ej.: service de las 500 hs, adelantado por parada de planta'
                  : 'Ej.: service de los 10.000 km, adelantado por viaje largo'
              }
              value={preventiveDescription}
              onChange={(e) => setPreventiveDescription(e.target.value)}
              rows={3}
            />
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-lg border border-dashed p-4">
          <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            En el paso siguiente vas a cargar directamente las reparaciones que necesita el{' '}
            {isOtherEquipment ? 'equipamiento' : 'equipo'}, sin partir de un checklist.
          </p>
        </div>
      )}
    </div>
  );
}

interface PreventiveProgramListProps {
  programs: PreventiveProgramOption[];
  isLoading: boolean;
  hasError: boolean;
  onRetry?: () => void;
  selectedId: string;
  onSelect: (id: string) => void;
  isOtherEquipment: boolean;
}

/** Programas de la empresa que aplican al recurso, con lo que incluye cada uno. */
function PreventiveProgramList({
  programs,
  isLoading,
  hasError,
  onRetry,
  selectedId,
  onSelect,
  isOtherEquipment,
}: PreventiveProgramListProps) {
  if (isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (hasError) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/30 bg-danger-subtle p-4 text-sm text-danger-subtle-foreground"
      >
        No se pudieron cargar los programas preventivos.
        {onRetry && (
          <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={onRetry}>
            Reintentar
          </Button>
        )}
      </div>
    );
  }

  if (programs.length === 0) {
    return (
      <div role="status" className="rounded-lg bg-muted p-4 text-center text-sm text-muted-foreground text-pretty">
        Todavía no hay programas preventivos para {isOtherEquipment ? 'equipamientos' : 'equipos'}. Se arman en
        Configuración → Taller → Preventivos.
      </div>
    );
  }

  return (
    <div role="radiogroup" aria-labelledby="preventive-program-label" className="grid gap-2">
      {programs.map((program) => {
        const selected = program.id === selectedId;
        const parts = [...program.groupNames, ...program.looseTaskNames];
        return (
          <button
            key={program.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onSelect(program.id)}
            className={cn(
              'flex min-h-14 w-full items-start gap-3 rounded-xl border bg-card p-4 text-left outline-none transition-colors hover:border-primary/50',
              'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
              selected && 'border-primary bg-primary/5'
            )}
          >
            <Layers aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium">{program.name}</span>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {program.taskCount === 1 ? '1 tarea' : `${program.taskCount} tareas`}
                </span>
              </span>
              {program.description && (
                <span className="mt-0.5 block text-sm text-muted-foreground text-pretty">{program.description}</span>
              )}
              {parts.length > 0 && (
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {parts.slice(0, 6).map((part) => (
                    <span
                      key={part}
                      className="max-w-full truncate rounded-md border bg-muted/50 px-2 py-0.5 text-xs text-muted-foreground"
                    >
                      {part}
                    </span>
                  ))}
                  {parts.length > 6 && (
                    <span className="rounded-md px-1 py-0.5 text-xs text-muted-foreground tabular-nums">
                      +{parts.length - 6}
                    </span>
                  )}
                </span>
              )}
            </span>
            <Check
              aria-hidden="true"
              className={cn('mt-0.5 h-5 w-5 shrink-0 text-primary', !selected && 'invisible')}
            />
          </button>
        );
      })}
    </div>
  );
}
