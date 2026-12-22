'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { TONE_TO_BADGE } from '@/features/Mantenimiento/lib/status-presentation';
import { cn } from '@/lib/utils';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Loader2, Send, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import type { ComplianceApplies } from '../../shared/compliance/types';
import { saveDocumentReviews } from '../actions/review';
import type { ReviewInfo, ReviewItemState } from '../lib/review-items.server';
import { REVIEW_STATE_UI, isReviewable, reviewTrail } from '../lib/review-ui';
import type { ReviewDecision } from '../schemas/review';

export interface ReviewRow {
  /** Clave de la fila (documento + cliente). */
  key: string;
  documentId: string | null;
  uploadedAt: string | null;
  customerId: string;
  title: ReactNode;
  /** Texto del título para lectores de pantalla (el título puede ser un enlace). */
  name: string;
  detail?: ReactNode;
  state: ReviewItemState;
  review: ReviewInfo | null;
}

interface ReviewBoardProps {
  kind: ComplianceApplies;
  rows: ReviewRow[];
  canReview: boolean;
  /** Qué se selecciona: "documento" (un cliente) o "cliente" (un documento). */
  noun: { one: string; many: string };
  /** Las acciones quedan fijas abajo (panel lateral con scroll). */
  stickyActions?: boolean;
}

const noteSchema = z.object({ note: z.string().trim().max(500) });

/** `[uno, varios]` */
const DONE: Record<ReviewDecision, readonly [string, string]> = {
  present: ['marcado como presentado', 'marcados como presentados'],
  approve: ['aprobado', 'aprobados'],
  reject: ['rechazado', 'rechazados'],
};

/**
 * Lista de documentos (o clientes) con su estado y las tres decisiones: presentar, aprobar y rechazar. Se elige una o varias
 * filas y se decide en la misma pantalla; el motivo del rechazo se pide ahí mismo, sin abrir otro diálogo.
 */
export function ReviewBoard({ kind, rows, canReview, noun, stickyActions = false }: ReviewBoardProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [asking, setAsking] = useState<'present' | 'reject' | null>(null);
  const [isPending, startTransition] = useTransition();
  const form = useForm<z.infer<typeof noteSchema>>({
    resolver: zodResolver(noteSchema),
    defaultValues: { note: '' },
  });

  const reviewable = rows.filter((row) => isReviewable(row.state));
  const chosen = reviewable.filter((row) => selected.has(row.key));
  const allChosen = reviewable.length > 0 && chosen.length === reviewable.length;

  const toggle = (key: string, checked: boolean) => {
    const next = new Set(selected);
    if (checked) next.add(key);
    else next.delete(key);
    setSelected(next);
  };

  const ask = (next: 'present' | 'reject' | null) => {
    form.reset({ note: '' });
    setAsking(next);
  };

  const save = (decision: ReviewDecision, note?: string) => {
    startTransition(async () => {
      const result = await saveDocumentReviews({
        kind,
        decision,
        documents: chosen.flatMap((row) =>
          row.documentId && row.uploadedAt
            ? [{ id: row.documentId, uploadedAt: row.uploadedAt, customerId: row.customerId }]
            : []
        ),
        ...(decision === 'reject' ? { reason: note } : {}),
        ...(decision === 'present' && note ? { presentedTo: note } : {}),
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        (result.saved === 1
          ? `1 ${noun.one} ${DONE[decision][0]}`
          : `${result.saved} ${noun.many} ${DONE[decision][1]}`) +
          (result.skipped > 0 ? `. ${result.skipped} sin guardar: cambió el archivo o está vencido` : '')
      );
      setSelected(new Set());
      ask(null);
      await queryClient.invalidateQueries();
      router.refresh();
    });
  };

  const submitNote = form.handleSubmit(({ note }) => {
    if (asking === 'reject' && !note) {
      form.setError('note', { message: 'Escribí el motivo del rechazo' });
      return;
    }
    if (asking === 'present' && note.length > 120) {
      form.setError('note', { message: 'Hasta 120 caracteres' });
      return;
    }
    if (asking) save(asking, note);
  });

  return (
    <div className="space-y-3">
      {canReview && reviewable.length > 1 && (
        <label className="flex min-h-10 items-center gap-3 px-3 text-sm">
          <Checkbox
            checked={allChosen}
            onCheckedChange={(checked) =>
              setSelected(checked === true ? new Set(reviewable.map((row) => row.key)) : new Set())
            }
            disabled={isPending}
          />
          Elegir todos los que se pueden revisar ({reviewable.length})
        </label>
      )}

      <ul className="divide-y rounded-lg border">
        {rows.map((row) => {
          const ui = REVIEW_STATE_UI[row.state];
          const Icon = ui.icon;
          const trail = reviewTrail(row.state, row.review);
          const selectable = canReview && isReviewable(row.state);
          return (
            <li
              key={row.key}
              className={cn('flex items-start gap-3 p-3', selected.has(row.key) && 'bg-brand-subtle/40')}
            >
              {canReview && (
                <Checkbox
                  className="mt-0.5"
                  checked={selected.has(row.key)}
                  onCheckedChange={(checked) => toggle(row.key, checked === true)}
                  disabled={!selectable || isPending}
                  aria-label={`Elegir ${row.name}`}
                />
              )}
              <div className="min-w-0 flex-1 space-y-0.5 text-sm">
                <div className="font-medium break-words">{row.title}</div>
                {row.detail && <div className="text-muted-foreground text-xs">{row.detail}</div>}
                {row.state === 'rechazado' && row.review?.reason && (
                  <p className="text-danger-subtle-foreground text-xs break-words">Motivo: {row.review.reason}</p>
                )}
                {trail && <p className="text-muted-foreground text-xs">{trail}</p>}
              </div>
              <Badge variant={TONE_TO_BADGE[ui.tone]}>
                <Icon aria-hidden="true" />
                {ui.label}
              </Badge>
            </li>
          );
        })}
      </ul>

      {canReview && reviewable.length > 0 && (
        <div className={cn('bg-card space-y-3 border-t pt-3', stickyActions && 'bg-background sticky bottom-0 pb-4')}>
          {asking ? (
            <Form {...form}>
              <form
                onSubmit={(event) => {
                  // La lista puede estar dentro de otra pantalla con formulario: este no lo dispara.
                  event.stopPropagation();
                  void submitNote(event);
                }}
                className="space-y-3"
              >
                <FormField
                  control={form.control}
                  name="note"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {asking === 'reject' ? 'Motivo del rechazo' : 'A quién se presentó (opcional)'}
                      </FormLabel>
                      <FormControl>
                        {asking === 'reject' ? (
                          <Textarea rows={2} autoFocus placeholder="Ej.: falta la firma" {...field} />
                        ) : (
                          <Input autoFocus placeholder="Ej.: estudio auditor del cliente" {...field} />
                        )}
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex flex-wrap justify-end gap-2">
                  <Button type="button" variant="ghost" onClick={() => ask(null)} disabled={isPending}>
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    variant={asking === 'reject' ? 'destructive' : 'default'}
                    disabled={isPending || chosen.length === 0}
                  >
                    {isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
                    {asking === 'reject' ? 'Rechazar' : 'Marcar como presentado'} ({chosen.length})
                  </Button>
                </div>
              </form>
            </Form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p role="status" className="text-muted-foreground text-sm tabular-nums">
                {chosen.length === 0
                  ? `Elegí ${noun.many} para revisar`
                  : `${chosen.length} ${chosen.length === 1 ? `${noun.one} elegido` : `${noun.many} elegidos`}`}
              </p>
              <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => ask('present')}
                  disabled={isPending || chosen.length === 0}
                >
                  <Send aria-hidden="true" />
                  Presentar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => ask('reject')}
                  disabled={isPending || chosen.length === 0}
                >
                  <X aria-hidden="true" />
                  Rechazar
                </Button>
                <Button type="button" onClick={() => save('approve')} disabled={isPending || chosen.length === 0}>
                  {isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
                  Aprobar
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
