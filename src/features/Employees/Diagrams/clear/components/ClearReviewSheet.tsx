'use client';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { usePermissions } from '@/features/Permissions/hooks/usePermissions';
import { Logger } from '@/lib/logger';
import { argentinaDate, formatDateAr } from '@/shared/lib/argentina-time';
import { useMutation } from '@tanstack/react-query';
import { ChevronDown, ExternalLink, Lock, RefreshCw, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { NoveltyBadge, NoveltyDot } from '../../load/components/NoveltyBadge';
import { useRefreshDiagramViews } from '../../load/hooks';
import { deleteDiagramsInBulk } from '../actions.server';
import type { ClearParams } from '../schemas';
import type { ClearPreviewEmployee, ClearPreviewType, DiagramClearPreview } from '../types';
import type { ClearResult } from './ClearResultPanel';

const logger = new Logger('Diagrams/ClearReviewSheet');

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

interface ClearReviewSheetProps {
  params: ClearParams;
  preview: DiagramClearPreview;
  onClose: () => void;
  /** Aviso sobre esta revisión (por ejemplo, que la lista se actualizó porque alguien cambió los días). */
  notice?: string;
  /** Los días cambiaron desde la revisión: hay que volver a buscarlos y mostrar el motivo. */
  onStale: (message: string) => void;
  onCleared: (result: ClearResult) => void;
}

/**
 * Revisión de la limpieza: cuántos días se borran, de quiénes y de qué tipo, con el detalle día por día. Los días con
 * parte diario se listan aparte con el enlace al parte y no se borran, igual que no se pisan en la carga masiva.
 */
export function ClearReviewSheet({ params, preview, notice, onClose, onStale, onCleared }: ClearReviewSheetProps) {
  const refreshDiagramViews = useRefreshDiagramViews();
  const { hasPermission } = usePermissions();
  const canDelete = hasPermission('empleados', 'clear_diagrams', 'delete');

  const today = argentinaDate();
  const typesById = new Map(preview.types.map((type) => [type.id, type]));
  const deletableDays = preview.employees.flatMap((employee) => employee.days.filter((day) => !day.dailyReportId));
  const pastCount = deletableDays.filter((day) => day.date < today).length;
  const commentCount = deletableDays.filter((day) => day.comments).length;

  const clearMutation = useMutation({
    mutationFn: () => deleteDiagramsInBulk(params, preview.fingerprint),
    onSuccess: (result) => {
      if (!result.ok) {
        onStale(result.message);
        return;
      }
      refreshDiagramViews();
      onCleared({ deleted: result.deleted, employees: result.employees, locked: preview.locked });
    },
    onError: (error: Error) => {
      logger.error('Error al limpiar diagramas', { data: { error } });
      toast.error('No se pudo completar la limpieza y no se borró nada. Volvé a intentar.');
    },
  });

  return (
    <Sheet open onOpenChange={(open) => (open || clearMutation.isPending ? undefined : onClose())}>
      <SheetContent className="w-full gap-0 p-0 sm:max-w-xl">
        <SheetHeader className="border-b p-4 pr-12">
          <SheetTitle>Revisar antes de borrar</SheetTitle>
          <SheetDescription>Todavía no se borró nada.</SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
          {notice ? (
            <Alert variant="info">
              <RefreshCw aria-hidden="true" />
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          ) : null}

          {preview.deletable > 0 ? (
            <div className="flex flex-col gap-3">
              <p className="text-lg leading-snug font-semibold text-pretty tabular-nums">
                Se {preview.deletable === 1 ? 'va a borrar' : 'van a borrar'} {plural(preview.deletable, 'día', 'días')}{' '}
                de {plural(preview.deletableEmployees, 'empleado', 'empleados')}
              </p>
              <ul aria-label="Días a borrar por tipo de novedad" className="flex flex-wrap gap-2">
                {preview.types
                  .filter((type) => type.count > 0)
                  .map((type) => (
                    <li key={type.id} className="flex items-center gap-2 rounded-full border px-3 py-1 text-sm">
                      <NoveltyDot color={type.color} />
                      {type.name}
                      <span className="font-mono font-semibold tabular-nums">{type.count}</span>
                    </li>
                  ))}
              </ul>
            </div>
          ) : (
            <p className="text-lg leading-snug font-semibold text-pretty">
              No hay días para borrar: todos los elegidos ya tienen parte diario
            </p>
          )}

          {preview.deletable > 0 ? (
            <Alert variant="warning">
              <TriangleAlert aria-hidden="true" />
              <AlertDescription>
                <ul className="list-disc space-y-1 pl-4">
                  <li>No se puede deshacer: para recuperarlos hay que volver a cargarlos.</li>
                  {pastCount > 0 ? (
                    <li>
                      {plural(pastCount, 'día es anterior', 'días son anteriores')} a hoy: van a cambiar los reportes y
                      el ausentismo de esas fechas.
                    </li>
                  ) : null}
                  {commentCount > 0 ? (
                    <li>{plural(commentCount, 'día tiene', 'días tienen')} un comentario, que también se borra.</li>
                  ) : null}
                </ul>
              </AlertDescription>
            </Alert>
          ) : null}

          {preview.locked > 0 ? (
            <Alert>
              <Lock aria-hidden="true" />
              <AlertDescription>
                {plural(preview.locked, 'día no se borra', 'días no se borran')} porque el empleado ya figura en un
                parte diario. Para {preview.locked === 1 ? 'borrarlo' : 'borrarlos'}, primero sacá al empleado del
                parte: el enlace está en el detalle.
              </AlertDescription>
            </Alert>
          ) : null}

          <section aria-labelledby="clear-detail" className="flex flex-col gap-2">
            <h3 id="clear-detail" className="text-sm font-medium">
              Detalle por empleado
            </h3>
            <ul className="flex flex-col gap-2">
              {preview.employees.map((employee) => (
                <li key={employee.id}>
                  <EmployeeDays
                    employee={employee}
                    typesById={typesById}
                    defaultOpen={preview.employees.length === 1}
                  />
                </li>
              ))}
            </ul>
          </section>
        </div>

        <SheetFooter className="flex-row flex-wrap justify-end border-t p-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={clearMutation.isPending}>
            {preview.deletable > 0 && canDelete ? 'Cancelar' : 'Volver'}
          </Button>
          {preview.deletable > 0 && canDelete ? (
            <Button
              type="button"
              variant="destructive"
              onClick={() => clearMutation.mutate()}
              disabled={clearMutation.isPending}
            >
              {clearMutation.isPending ? 'Borrando…' : `Borrar ${plural(preview.deletable, 'día', 'días')}`}
            </Button>
          ) : null}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

/** Días de un empleado. Las filas se montan al abrir el grupo: una limpieza grande puede tener miles. */
function EmployeeDays({
  employee,
  typesById,
  defaultOpen,
}: {
  employee: ClearPreviewEmployee;
  typesById: Map<string, ClearPreviewType>;
  defaultOpen: boolean;
}) {
  const [opened, setOpened] = useState(defaultOpen);
  const locked = employee.days.filter((day) => day.dailyReportId).length;
  const deletable = employee.days.length - locked;

  return (
    <details
      open={opened}
      className="group rounded-lg border"
      onToggle={(event) => setOpened(event.currentTarget.open)}
    >
      <summary className="focus-visible:ring-ring/50 flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-lg px-3 py-2 text-sm outline-none focus-visible:ring-[3px] [&::-webkit-details-marker]:hidden">
        <ChevronDown
          aria-hidden="true"
          className="text-muted-foreground size-4 shrink-0 -rotate-90 transition-transform group-open:rotate-0"
        />
        <span className="min-w-0 flex-1 truncate font-medium" title={employee.label}>
          {employee.label}
        </span>
        <span className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 tabular-nums">
          {deletable > 0 ? <Badge variant="destructive">{plural(deletable, 'día', 'días')}</Badge> : null}
          {locked > 0 ? <Badge variant="secondary">{plural(locked, 'con parte', 'con parte')}</Badge> : null}
        </span>
      </summary>
      {opened ? (
        <ul className="max-h-72 divide-y overflow-y-auto border-t">
          {employee.days.map((day) => {
            const type = typesById.get(day.typeId);
            return (
              <li key={day.date} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                <span className="font-mono tabular-nums">{formatDateAr(day.date)}</span>
                <NoveltyBadge name={type?.name} color={type?.color} />
                {day.dailyReportId ? (
                  <Link
                    href={`/dashboard/operations/${day.dailyReportId}`}
                    target="_blank"
                    className="text-brand-ink focus-visible:ring-ring/50 ml-auto inline-flex items-center gap-1 rounded text-xs font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]"
                  >
                    No se borra: ver el parte
                    <ExternalLink aria-label="(se abre en otra pestaña)" className="size-3" />
                  </Link>
                ) : null}
                {day.comments ? (
                  <span className="text-muted-foreground w-full text-xs break-words">{day.comments}</span>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </details>
  );
}
