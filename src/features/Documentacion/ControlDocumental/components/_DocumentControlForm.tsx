'use client';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { formatArgentinaDateTime } from '@/shared/lib/argentina-time';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { updateDocumentControl, type DocumentControlOverview } from '../actions/settings';
import type { ExistingDocuments } from '../schemas/review';

const PATHS = [
  {
    enabled: false,
    title: 'Sin control documental',
    points: [
      'Subís los documentos y te avisamos cuándo vencen.',
      'Lo cargado y vigente queda aprobado solo.',
      'Una persona o un equipo cumple si tiene todo cargado y sin vencer.',
    ],
  },
  {
    enabled: true,
    title: 'Con control documental',
    points: [
      'Cada documento se presenta, aprueba o rechaza por cliente.',
      'El mismo documento puede estar aprobado para uno y rechazado para otro.',
      'La matriz por cliente dice quién está habilitado, y quién rechazó qué y por qué.',
    ],
  },
] as const;

export function _DocumentControlForm({ overview }: { overview: DocumentControlOverview }) {
  const { enabled, canUpdate, documents, decisions, changedAt, changedBy } = overview;
  const router = useRouter();
  const queryClient = useQueryClient();
  const switchId = useId();
  const [open, setOpen] = useState(false);
  const [existing, setExisting] = useState<ExistingDocuments>('approve');
  const [isPending, startTransition] = useTransition();
  const count = `${documents.toLocaleString('es-AR')} ${documents === 1 ? 'documento cargado' : 'documentos cargados'}`;

  const confirm = () => {
    startTransition(async () => {
      const result = await updateDocumentControl(enabled ? { enabled: false } : { enabled: true, existing });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        enabled
          ? 'Control documental apagado'
          : existing === 'approve'
            ? `Control documental encendido. Quedaron ${result.approved.toLocaleString('es-AR')} aprobaciones registradas`
            : 'Control documental encendido. Todo quedó sin presentar'
      );
      setOpen(false);
      await queryClient.invalidateQueries();
      router.refresh();
    });
  };

  const options: { value: ExistingDocuments; title: string; description: string }[] = [
    {
      value: 'approve',
      title: 'Darlos por aprobados',
      description:
        'Quedan aprobados para cada cliente al que está afectado cada recurso. Solo lo que subas o renueves desde ahora pasa por revisión.' +
        (decisions > 0 ? ' Lo que un cliente ya rechazó sigue rechazado.' : ''),
    },
    {
      value: 'pending',
      title: 'Dejar todo pendiente',
      description:
        'Partís de cero: nadie figura habilitado hasta que apruebes sus documentos.' +
        (decisions > 0 ? ' Las revisiones anteriores dejan de contar.' : ''),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <Label htmlFor={switchId} className="text-base font-semibold">
            Control documental por cliente
          </Label>
          <p className="text-muted-foreground text-sm">
            {enabled ? 'Encendido' : 'Apagado'}
            {changedAt && ` · último cambio ${formatArgentinaDateTime(changedAt)}${changedBy ? `, ${changedBy}` : ''}`}
          </p>
        </div>
        <Switch
          id={switchId}
          checked={enabled}
          onCheckedChange={() => {
            setExisting('approve');
            setOpen(true);
          }}
          disabled={!canUpdate || isPending}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {PATHS.map((path) => {
          const isCurrent = path.enabled === enabled;
          return (
            <section
              key={path.title}
              className={cn('space-y-3 rounded-lg border p-4', isCurrent && 'border-brand bg-brand-subtle/40')}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">{path.title}</h3>
                {isCurrent && <Badge>En uso</Badge>}
              </div>
              <ul className="space-y-2 text-sm">
                {path.points.map((point) => (
                  <li key={point} className="flex gap-2">
                    <Check className="text-brand-ink mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    {point}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {!canUpdate && (
        <p className="text-muted-foreground text-sm">
          Para cambiarlo hace falta permiso para editar el control documental.
        </p>
      )}

      <AlertDialog open={open} onOpenChange={(next) => !isPending && setOpen(next)}>
        <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {enabled ? '¿Apagar el control documental?' : '¿Encender el control documental?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {enabled
                ? 'Todo lo cargado y vigente vuelve a contar como aprobado para todos los clientes, incluso lo que alguno rechazó. Las revisiones hechas no se borran: vuelven si lo encendés de nuevo.'
                : `Desde ahora cada documento hay que aprobarlo por cliente. Tenés ${count} de personal y equipos afectados a clientes. ¿Qué hacemos con lo que ya está?`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {!enabled && (
            <RadioGroup
              value={existing}
              onValueChange={(value) => setExisting(value === 'pending' ? 'pending' : 'approve')}
              aria-label="Qué hacer con los documentos ya cargados"
              className="gap-3"
              disabled={isPending}
            >
              {options.map((option) => (
                <Label
                  key={option.value}
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-lg border p-3 font-normal',
                    existing === option.value && 'border-brand bg-brand-subtle/40'
                  )}
                >
                  <RadioGroupItem value={option.value} className="mt-0.5" />
                  <span className="space-y-1">
                    <span className="block text-sm font-medium">{option.title}</span>
                    <span className="text-muted-foreground block text-sm leading-normal">{option.description}</span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancelar</AlertDialogCancel>
            <Button type="button" onClick={confirm} disabled={isPending}>
              {isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
              {enabled ? 'Apagar' : 'Encender'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
