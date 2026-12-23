'use client';

import { Button } from '@/components/ui/button';
import { Form, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Skeleton } from '@/components/ui/skeleton';
import { usePermissions } from '@/features/Permissions/hooks/usePermissions';
import { Logger } from '@/lib/logger';
import { StateBlock } from '@/shared/components/common/StateBlock';
import { argentinaDate } from '@/shared/lib/argentina-time';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { MASSIVE_MAX_EMPLOYEES, MASSIVE_MAX_RANGES } from '../../lib/massive-limits';
import { dateToIsoDay, isoDayToDate } from '../../lib/massive-ranges';
import { DateRangeList } from '../../load/components/DateRangeList';
import { EmployeeChips } from '../../load/components/EmployeeChips';
import { LoadSection } from '../../load/components/LoadSection';
import { getDiagramClearCatalog, getDiagramClearPreview } from '../actions.server';
import { CLEAR_MAX_TOTAL_DAYS } from '../lib/clear-limits';
import { collapseDaysToRanges, readRangeFromUrl } from '../lib/clear-selection';
import { clearFormSchema, type ClearFormValues, type ClearParams } from '../schemas';
import type { DiagramClearPreview } from '../types';
import type { ClearResult } from './ClearResultPanel';
import { ClearReviewSheet } from './ClearReviewSheet';
import { LooseDaysPicker } from './LooseDaysPicker';
import { NoveltyTypeChecks } from './NoveltyTypeChecks';
import { ScopeOptions } from './ScopeOptions';

const logger = new Logger('Diagrams/ClearForm');

const EMPLOYEE_SCOPES = [
  { value: 'some', label: 'Elegir empleados' },
  { value: 'all', label: 'Todos los empleados activos' },
] as const;

const DATE_MODES = [
  { value: 'ranges', label: 'Rangos de fechas' },
  { value: 'days', label: 'Días sueltos' },
] as const;

const TYPE_SCOPES = [
  { value: 'all', label: 'Todas las novedades' },
  { value: 'some', label: 'Solo algunas' },
] as const;

interface PendingReview {
  params: ClearParams;
  preview: DiagramClearPreview;
  notice?: string;
}

function buildParams(data: ClearFormValues): ClearParams {
  return {
    employeeIds: data.employeeScope === 'all' ? null : data.employees.map((employee) => employee.id),
    ranges:
      data.dateMode === 'days'
        ? collapseDaysToRanges(data.days.map(dateToIsoDay))
        : data.dateRanges.map((range) => ({ from: dateToIsoDay(range.from), to: dateToIsoDay(range.to) })),
    diagramTypeIds: data.typeScope === 'all' ? null : data.diagramTypeIds,
  };
}

/** Formulario de la limpieza: a quiénes, qué días y qué novedades. No borra: abre la revisión. */
export function ClearForm({ onCompleted }: { onCompleted: (result: ClearResult) => void }) {
  const searchParams = useSearchParams();
  const { hasPermission } = usePermissions();
  const canDelete = hasPermission('empleados', 'clear_diagrams', 'delete');
  const [review, setReview] = useState<PendingReview | null>(null);

  const catalogQuery = useQuery({
    queryKey: ['diagram-clear-catalog'],
    queryFn: () => getDiagramClearCatalog(),
    staleTime: 5 * 60 * 1000,
  });

  // Desde el calendario llega el período que se estaba mirando; si no, arranca en hoy (hora argentina).
  const today = argentinaDate();
  const initialRange = readRangeFromUrl(searchParams) ?? { from: today, to: today };

  const form = useForm<ClearFormValues>({
    resolver: zodResolver(clearFormSchema),
    defaultValues: {
      employeeScope: 'some',
      employees: [],
      dateMode: 'ranges',
      dateRanges: [{ from: isoDayToDate(initialRange.from), to: isoDayToDate(initialRange.to) }],
      days: [],
      typeScope: 'all',
      diagramTypeIds: [],
    },
  });

  const previewMutation = useMutation({
    mutationFn: (params: ClearParams) => getDiagramClearPreview(params),
    onError: (error: Error) => {
      logger.error('Error al revisar la limpieza', { data: { error } });
      toast.error('No se pudieron buscar los días cargados. Volvé a intentar.');
    },
  });

  const openReview = (params: ClearParams, notice?: string) => {
    previewMutation.mutate(params, {
      onSuccess: (preview) => {
        if (!preview.ok) {
          toast.warning(preview.message);
          setReview(null);
          return;
        }
        setReview(preview.employees.length > 0 ? { params, preview, notice } : null);
      },
    });
  };

  const employeeScope = form.watch('employeeScope');
  const dateMode = form.watch('dateMode');
  const typeScope = form.watch('typeScope');
  // El aviso de «no hay días» vale solo para la selección que se revisó: al cambiar un criterio desaparece.
  const nothingFound =
    previewMutation.data?.ok === true &&
    previewMutation.data.employees.length === 0 &&
    JSON.stringify(previewMutation.variables) === JSON.stringify(buildParams(form.watch()));

  return (
    <>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit((data) => openReview(buildParams(data)))}
          className="flex max-w-3xl flex-col gap-8"
          noValidate
        >
          <LoadSection step={1} title="Empleados">
            <div className="flex flex-col gap-3">
              <ScopeOptions
                value={employeeScope}
                onChange={(scope) => {
                  form.setValue('employeeScope', scope);
                  form.clearErrors('employees');
                }}
                options={EMPLOYEE_SCOPES}
                ariaLabel="A qué empleados se les limpia el diagrama"
              />
              {employeeScope === 'some' ? (
                <FormField
                  control={form.control}
                  name="employees"
                  render={({ field, fieldState }) => (
                    <FormItem>
                      <EmployeeChips
                        value={field.value}
                        onChange={(employees) => {
                          form.setValue('employees', employees, { shouldValidate: form.formState.isSubmitted });
                        }}
                        max={MASSIVE_MAX_EMPLOYEES}
                        invalid={Boolean(fieldState.error)}
                        withFilters
                        workflowOptions={(catalogQuery.data?.workDiagrams ?? []).map((workDiagram) => ({
                          value: workDiagram.id,
                          label: workDiagram.name,
                        }))}
                        ariaLabel="Empleados de la limpieza"
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}
            </div>
          </LoadSection>

          <LoadSection step={2} title="Fechas" description="Se admiten fechas pasadas y futuras.">
            <div className="flex flex-col gap-3">
              <ScopeOptions
                value={dateMode}
                onChange={(mode) => {
                  form.setValue('dateMode', mode);
                  form.clearErrors(['dateRanges', 'days']);
                }}
                options={DATE_MODES}
                ariaLabel="Cómo se eligen las fechas"
              />
              {dateMode === 'ranges' ? (
                <DateRangeList maxRanges={MASSIVE_MAX_RANGES} maxTotalDays={CLEAR_MAX_TOTAL_DAYS} />
              ) : (
                <FormField
                  control={form.control}
                  name="days"
                  render={({ field }) => (
                    <FormItem>
                      <LooseDaysPicker
                        value={field.value}
                        onChange={(days) => {
                          form.setValue('days', days, { shouldValidate: form.formState.isSubmitted });
                        }}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>
          </LoadSection>

          <LoadSection step={3} title="Novedades">
            <div className="flex flex-col gap-3">
              <ScopeOptions
                value={typeScope}
                onChange={(scope) => {
                  form.setValue('typeScope', scope);
                  form.clearErrors('diagramTypeIds');
                }}
                options={TYPE_SCOPES}
                ariaLabel="Qué novedades se limpian"
              />
              {typeScope === 'some' ? (
                <FormField
                  control={form.control}
                  name="diagramTypeIds"
                  render={({ field }) => (
                    <FormItem>
                      {catalogQuery.isPending ? (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <Skeleton className="h-11 w-full" />
                          <Skeleton className="h-11 w-full" />
                        </div>
                      ) : catalogQuery.isError ? (
                        <StateBlock
                          variant="error"
                          className="rounded-md border"
                          title="No se pudieron cargar las novedades"
                          action={
                            <Button type="button" variant="outline" size="sm" onClick={() => catalogQuery.refetch()}>
                              Reintentar
                            </Button>
                          }
                        />
                      ) : (
                        <NoveltyTypeChecks
                          options={catalogQuery.data.diagramTypes}
                          value={field.value}
                          onChange={(ids) => {
                            form.setValue('diagramTypeIds', ids, { shouldValidate: form.formState.isSubmitted });
                          }}
                        />
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}
            </div>
          </LoadSection>

          <div className="flex flex-col sm:pl-9">
            <div role="status">
              {nothingFound ? (
                <p className="bg-muted/40 mb-3 rounded-lg border px-4 py-3 text-sm">
                  No hay ningún día cargado con esa selección. Probá con otras fechas, empleados o novedades.
                </p>
              ) : null}
            </div>
            {canDelete ? (
              <Button
                type="submit"
                size="lg"
                className="w-full sm:w-auto sm:self-start"
                disabled={previewMutation.isPending}
              >
                {previewMutation.isPending ? 'Buscando…' : 'Revisar qué se borra'}
              </Button>
            ) : (
              <p className="text-muted-foreground text-sm">No tenés permiso para borrar diagramas.</p>
            )}
          </div>
        </form>
      </Form>

      {review ? (
        <ClearReviewSheet
          params={review.params}
          preview={review.preview}
          onClose={() => setReview(null)}
          notice={review.notice}
          onStale={(message) => openReview(review.params, message)}
          onCleared={(result) => {
            setReview(null);
            onCompleted(result);
          }}
        />
      ) : null}
    </>
  );
}
