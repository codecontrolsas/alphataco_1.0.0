'use client';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ExternalLink, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { deleteCovenant, getCovenantDeletionInfo, type CovenantUsage } from '../actions/covenants.server';

interface DeleteCovenantButtonProps {
  covenant: { id: string; name: string };
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * Baja de un convenio. Al abrir revisa si algo lo usa: si está en uso muestra qué lo usa, con el enlace a cada uno, en
 * lugar del botón de eliminar.
 */
export default function DeleteCovenantButton({ covenant }: DeleteCovenantButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const infoQuery = useQuery({
    queryKey: ['covenant-deletion-info', covenant.id],
    queryFn: () => getCovenantDeletionInfo(covenant.id),
    enabled: open,
    staleTime: 0,
    gcTime: 0,
  });
  const info = infoQuery.data;
  const isInUse = info?.ok === true && (info.usage.employees.total > 0 || info.usage.documentTypes.total > 0);
  const canConfirm = info?.ok === true && !isInUse && !infoQuery.isFetching;
  const loadError = infoQuery.isError
    ? 'No se pudo revisar si el convenio está en uso.'
    : info?.ok === false
      ? info.error
      : null;

  const mutation = useMutation({
    mutationFn: () => deleteCovenant(covenant.id),
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error(result.error);
        void infoQuery.refetch();
        return;
      }
      toast.success(`Convenio "${covenant.name}" eliminado`);
      setOpen(false);
      router.refresh();
    },
    onError: () => toast.error('Ocurrió un error inesperado. Intentá nuevamente.'),
  });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-destructive"
          aria-label={`Eliminar convenio ${covenant.name}`}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-balance break-words">
            {isInUse ? 'No se puede eliminar: está en uso' : '¿Eliminar este convenio?'}
          </AlertDialogTitle>
          <AlertDialogDescription className="break-words">{covenant.name}</AlertDialogDescription>
        </AlertDialogHeader>

        <div aria-live="polite" className="min-w-0 text-sm">
          {infoQuery.isPending ? (
            <div className="space-y-2">
              <span className="sr-only">Revisando si está en uso…</span>
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ) : loadError ? (
            <p className="text-destructive">{loadError}</p>
          ) : info?.ok && isInUse ? (
            <UsageDetail usage={info.usage} />
          ) : info?.ok ? (
            <p>
              Nadie lo usa.{' '}
              {info.categories > 0
                ? `También se ${info.categories === 1 ? 'elimina su categoría' : `eliminan sus ${info.categories} categorías`}. `
                : ''}
              No se puede deshacer.
            </p>
          ) : null}
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel type="button">{isInUse ? 'Cerrar' : 'Cancelar'}</AlertDialogCancel>
          {isInUse ? null : (
            <Button
              type="button"
              variant="destructive"
              disabled={!canConfirm || mutation.isPending}
              onClick={() => mutation.mutate()}
            >
              {mutation.isPending ? 'Eliminando…' : 'Eliminar convenio'}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const DOCUMENT_TYPES_HREF = '/dashboard/configuration?tab=documentos&subtab=';

function UsageDetail({ usage }: { usage: CovenantUsage }) {
  const { employees, documentTypes } = usage;
  return (
    <div className="space-y-4">
      {employees.total > 0 && (
        <UsageGroup
          title={plural(employees.total, 'empleado', 'empleados')}
          hint="Cambiales el convenio o la categoría en su ficha."
          hidden={employees.total - employees.items.length}
          items={employees.items.map((employee) => ({
            id: employee.id,
            label: `[${employee.file}] ${employee.name}${employee.isActive ? '' : ' (dado de baja)'}`,
            href: `/dashboard/employee/action?action=edit&employee_id=${employee.id}`,
          }))}
        />
      )}
      {documentTypes.total > 0 && (
        <UsageGroup
          title={plural(documentTypes.total, 'tipo de documento', 'tipos de documento')}
          hint="Sacalo de sus condiciones."
          hidden={documentTypes.total - documentTypes.items.length}
          items={documentTypes.items.map((type) => ({
            id: type.id,
            label: type.name,
            href: `${DOCUMENT_TYPES_HREF}${type.applies === 'Persona' ? 'Personas' : type.applies}`,
          }))}
        />
      )}
    </div>
  );
}

interface UsageGroupProps {
  title: string;
  hint: string;
  items: { id: string; label: string; href: string }[];
  /** Cuántos más hay que no se listan. */
  hidden: number;
}

function UsageGroup({ title, hint, items, hidden }: UsageGroupProps) {
  return (
    <section className="space-y-2">
      <p>
        <span className="font-medium tabular-nums">
          Lo {items.length + hidden === 1 ? 'usa' : 'usan'} {title}.
        </span>{' '}
        <span className="text-muted-foreground">{hint}</span>
      </p>
      <ul className="divide-y rounded-lg border">
        {items.map((item) => (
          <li key={item.id}>
            <Link
              href={item.href}
              target="_blank"
              className="flex min-h-10 items-center gap-2 rounded-lg px-3 py-2 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span className="min-w-0 flex-1 break-words">{item.label}</span>
              <ExternalLink
                aria-label="(se abre en otra pestaña)"
                className="size-3.5 shrink-0 text-muted-foreground"
              />
            </Link>
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className="text-muted-foreground tabular-nums">y {hidden} más.</p>}
    </section>
  );
}
