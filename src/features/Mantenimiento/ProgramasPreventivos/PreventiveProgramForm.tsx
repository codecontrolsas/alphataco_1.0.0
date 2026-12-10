'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { MultiSelectCombobox } from '@/components/ui/multi-select-combobox';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { invalidateAllMaintenanceQueries } from '@/features/Mantenimiento/utils/queryInvalidation';
import { usePermissions } from '@/features/Permissions/hooks/usePermissions';
import { useCatalogSheetBusy } from '@/shared/components/common/CatalogFormSheet';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import {
  createPreventiveProgramAction,
  deletePreventiveProgramAction,
  fetchPreventiveProgramByIdAction,
  updatePreventiveProgramAction,
  type PreventiveProgramCatalog,
  type PreventiveProgramRow,
} from './actions/preventiveProgramActions';
import {
  PROGRAM_TARGETS,
  PROGRAM_TARGET_LABELS,
  preventiveProgramFormSchema,
  type PreventiveProgramFormValues,
  type ProgramTarget,
} from './schemas/preventive-programs';

type Catalog = Pick<PreventiveProgramCatalog, 'repairTypes' | 'groups'>;

const EMPTY_VALUES: PreventiveProgramFormValues = {
  name: '',
  description: '',
  applies_to: 'both',
  is_active: true,
  repair_type_ids: [],
  group_ids: [],
};

function diffIds(baseline: string[], current: string[]) {
  return {
    add: current.filter((id) => !baseline.includes(id)),
    remove: baseline.filter((id) => !current.includes(id)),
  };
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

/** Opciones del selector: lo inactivo solo aparece si ya estaba en el programa. */
function optionsFor(rows: { id: string; name: string; is_active: boolean }[], selected: string[]) {
  return rows
    .filter((row) => row.is_active || selected.includes(row.id))
    .map((row) => ({ value: row.id, label: row.is_active ? row.name : `${row.name} (inactivo)` }));
}

/** Nombres de lo elegido, para verlo sin abrir el selector. */
function SelectedNames({ options, values }: { options: { id: string; name: string }[]; values: string[] }) {
  if (values.length === 0) return null;
  const names = new Map(options.map((option) => [option.id, option.name]));
  return (
    <ul aria-label="Elegidos" className="flex flex-wrap gap-1.5">
      {values.map((id) => (
        <li key={id}>
          <Badge variant="secondary" className="max-w-full truncate font-normal">
            {names.get(id) ?? 'Sin nombre'}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

interface FormBodyProps {
  program: PreventiveProgramRow | null;
  catalog: Catalog;
  onDone: () => void;
}

function PreventiveProgramFormBody({ program, catalog, onDone }: FormBodyProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const setBusy = useCatalogSheetBusy();
  const { hasPermission } = usePermissions();
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const baselineTypes = program?.items.flatMap((item) => (item.repair_type_id ? [item.repair_type_id] : [])) ?? [];
  const baselineGroups = program?.items.flatMap((item) => (item.group_id ? [item.group_id] : [])) ?? [];

  const form = useForm<PreventiveProgramFormValues>({
    resolver: zodResolver(preventiveProgramFormSchema),
    defaultValues: program
      ? {
          name: program.name,
          description: program.description ?? '',
          applies_to: (PROGRAM_TARGETS as readonly string[]).includes(program.applies_to)
            ? (program.applies_to as ProgramTarget)
            : 'both',
          is_active: program.is_active,
          repair_type_ids: baselineTypes,
          group_ids: baselineGroups,
        }
      : EMPTY_VALUES,
  });

  const [typeIds, groupIds] = useWatch({ control: form.control, name: ['repair_type_ids', 'group_ids'] });
  const groupTaskCount = catalog.groups
    .filter((group) => groupIds.includes(group.id))
    .reduce((sum, group) => sum + group._count.maintenance_group_type_of_repairs, 0);
  const typesDelta = diffIds(baselineTypes, typeIds);
  const groupsDelta = diffIds(baselineGroups, groupIds);

  const afterMutation = () => {
    invalidateAllMaintenanceQueries(queryClient);
    queryClient.invalidateQueries({ queryKey: ['preventive-program'] });
    queryClient.invalidateQueries({ queryKey: ['preventive-programs'] });
    onDone();
    router.refresh();
  };

  const handleSubmit = async (values: PreventiveProgramFormValues) => {
    if (isSaving) return;
    setIsSaving(true);
    setBusy(true);
    try {
      const data = {
        name: values.name,
        description: values.description,
        applies_to: values.applies_to,
        is_active: values.is_active,
      };
      if (!program) {
        const result = await createPreventiveProgramAction(data, {
          repairTypeIds: values.repair_type_ids,
          groupIds: values.group_ids,
        });
        if (result.error) {
          toast.error(result.error);
          return;
        }
        toast.success('Programa creado');
      } else {
        const result = await updatePreventiveProgramAction(program.id, data, {
          repairTypes: typesDelta,
          groups: groupsDelta,
        });
        if (result.error) {
          toast.error(result.error);
          return;
        }
        const changes = result.added + result.removed;
        toast.success(
          changes === 0
            ? 'Programa actualizado'
            : `Programa actualizado: ${plural(result.added, 'ítem agregado', 'ítems agregados')}, ${plural(result.removed, 'quitado', 'quitados')}`
        );
      }
      afterMutation();
    } catch {
      toast.error('Ocurrió un error inesperado. Intentá nuevamente.');
    } finally {
      setBusy(false);
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!program) return;
    setIsSaving(true);
    setBusy(true);
    try {
      const result = await deletePreventiveProgramAction(program.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success('Programa borrado');
      setConfirmDelete(false);
      afterMutation();
    } catch {
      toast.error('Ocurrió un error inesperado. Intentá nuevamente.');
    } finally {
      setBusy(false);
      setIsSaving(false);
    }
  };

  const canDelete = !!program && hasPermission('configuracion', 'preventive_programs', 'delete');
  const usedIn = program?._count.maintenance_requests ?? 0;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-5">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombre</FormLabel>
              <FormControl>
                <Input {...field} placeholder="Ej.: Service de 10.000 km" autoComplete="off" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="applies_to"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Se puede pedir para</FormLabel>
              <FormControl>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  className="flex-wrap justify-start"
                  value={field.value}
                  onValueChange={(value) => {
                    if ((PROGRAM_TARGETS as readonly string[]).includes(value)) field.onChange(value);
                  }}
                >
                  {PROGRAM_TARGETS.map((target) => (
                    <ToggleGroupItem
                      key={target}
                      type="button"
                      value={target}
                      className="data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground px-4"
                    >
                      {PROGRAM_TARGET_LABELS[target]}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex flex-col gap-4 rounded-lg border bg-muted/30 p-4">
          <FormField
            control={form.control}
            name="group_ids"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Grupos de mantenimiento</FormLabel>
                <FormControl>
                  <MultiSelectCombobox
                    options={optionsFor(catalog.groups, field.value)}
                    emptyMessage="No hay grupos cargados"
                    selectedValues={field.value}
                    onChange={field.onChange}
                    placeholder="Elegir grupos"
                    searchPlaceholder="Buscar grupos…"
                    matchTriggerWidth
                    aria-label="Grupos de mantenimiento"
                    selectedLabel={(count) => plural(count, 'grupo elegido', 'grupos elegidos')}
                  />
                </FormControl>
                <SelectedNames options={catalog.groups} values={field.value} />
                <FormDescription>Cada grupo suma todas sus tareas al pedido.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="repair_type_ids"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Tareas sueltas</FormLabel>
                <FormControl>
                  <MultiSelectCombobox
                    options={optionsFor(catalog.repairTypes, field.value)}
                    emptyMessage="No hay tipos de reparación cargados"
                    selectedValues={field.value}
                    onChange={field.onChange}
                    placeholder="Elegir tareas"
                    searchPlaceholder="Buscar tareas…"
                    matchTriggerWidth
                    aria-label="Tareas sueltas"
                    selectedLabel={(count) => plural(count, 'tarea elegida', 'tareas elegidas')}
                  />
                </FormControl>
                <SelectedNames options={catalog.repairTypes} values={field.value} />
                <FormMessage />
              </FormItem>
            )}
          />
          <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
            {groupIds.length + typeIds.length === 0
              ? 'Sin tareas ni grupos elegidos.'
              : `${plural(groupIds.length, 'grupo', 'grupos')} (${plural(groupTaskCount, 'tarea', 'tareas')}) y ${plural(typeIds.length, 'tarea suelta', 'tareas sueltas')}.`}
          </p>
          {program && (typesDelta.remove.length > 0 || groupsDelta.remove.length > 0) ? (
            <p className="text-sm font-medium text-destructive">
              Se quitan {plural(typesDelta.remove.length + groupsDelta.remove.length, 'ítem', 'ítems')} del programa.
            </p>
          ) : null}
        </div>

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Descripción (opcional)</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  value={field.value ?? ''}
                  placeholder="Ej.: cambio de aceite, filtros y revisión general"
                  className="min-h-[72px] resize-y"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="is_active"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between gap-4 rounded-lg border p-3">
              <div className="space-y-0.5">
                <FormLabel>Activo</FormLabel>
                <FormDescription>Un programa inactivo no aparece en Nuevo pedido.</FormDescription>
              </div>
              <FormControl>
                <Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Programa activo" />
              </FormControl>
            </FormItem>
          )}
        />

        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Button variant="brand" type="submit" disabled={isSaving}>
            {isSaving ? 'Guardando…' : program ? 'Guardar cambios' : 'Crear programa'}
          </Button>
          <Button type="button" variant="outline" onClick={onDone} disabled={isSaving}>
            Cancelar
          </Button>
          {canDelete ? (
            <Button
              type="button"
              variant="ghost"
              className="ml-auto text-destructive hover:text-destructive"
              onClick={() => setConfirmDelete(true)}
              disabled={isSaving}
            >
              Borrar programa
            </Button>
          ) : null}
        </div>
      </form>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Borrar «{program?.name}»?</AlertDialogTitle>
            <AlertDialogDescription>
              {usedIn > 0
                ? `Ya se usó en ${plural(usedIn, 'pedido', 'pedidos')}: se puede desactivar, pero no borrar.`
                : 'El programa deja de existir. Los pedidos ya hechos no cambian.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSaving}>Volver</AlertDialogCancel>
            {usedIn === 0 ? (
              <AlertDialogAction
                onClick={(event) => {
                  event.preventDefault();
                  void handleDelete();
                }}
                disabled={isSaving}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {isSaving ? 'Borrando…' : 'Borrar programa'}
              </AlertDialogAction>
            ) : null}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Form>
  );
}

interface PreventiveProgramFormProps {
  program: PreventiveProgramRow | null;
  catalog: Catalog;
  onDone: () => void;
}

/** Al editar, el programa se lee de la base al abrirlo: las altas y bajas se calculan contra ese dato. */
export default function PreventiveProgramForm({ program, catalog, onDone }: PreventiveProgramFormProps) {
  const baseline = useQuery({
    queryKey: ['preventive-program', program?.id],
    queryFn: () => fetchPreventiveProgramByIdAction(program!.id),
    enabled: !!program,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  });

  if (!program) return <PreventiveProgramFormBody key="new" program={null} catalog={catalog} onDone={onDone} />;

  if (baseline.isPending) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  const fresh = baseline.data?.program ?? null;
  if (baseline.isError || !fresh) {
    return (
      <div role="alert" className="flex flex-col gap-2 text-sm">
        <p className="text-destructive">No se pudieron cargar los datos actuales del programa.</p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => baseline.refetch()}>
            Reintentar
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={onDone}>
            Cancelar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <PreventiveProgramFormBody
      key={`${fresh.id}-${baseline.dataUpdatedAt}`}
      program={fresh}
      catalog={catalog}
      onDone={onDone}
    />
  );
}
