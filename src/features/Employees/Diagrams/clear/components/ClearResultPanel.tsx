'use client';

import { Button } from '@/components/ui/button';
import { CalendarDays, CheckCircle2, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useCalendarHref } from '../../load/hooks';

export interface ClearResult {
  deleted: number;
  employees: number;
  /** Días que quedaron como estaban porque el empleado figura en un parte diario. */
  locked: number;
}

/** Foco al montar: el lector de pantalla anuncia el resultado y el teclado queda donde está lo nuevo. */
const focusOnMount = (node: HTMLElement | null) => node?.focus();

/** Resultado de la limpieza con lo que se borró de verdad y cómo seguir. */
export function ClearResultPanel({ result, onReset }: { result: ClearResult; onReset: () => void }) {
  const calendarHref = useCalendarHref();

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div role="status" className="flex items-start gap-3">
        <span className="bg-ok-subtle text-ok-subtle-foreground flex size-10 shrink-0 items-center justify-center rounded-full">
          <CheckCircle2 aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <h3
            ref={focusOnMount}
            tabIndex={-1}
            className="text-lg leading-tight font-semibold tabular-nums outline-none"
          >
            Se {result.deleted === 1 ? 'borró 1 día' : `borraron ${result.deleted} días`} de {result.employees}{' '}
            {result.employees === 1 ? 'empleado' : 'empleados'}
          </h3>
          <p className="text-muted-foreground text-sm">
            {result.locked > 0
              ? `${result.locked === 1 ? 'Quedó 1 día' : `Quedaron ${result.locked} días`} sin tocar porque ya ${
                  result.locked === 1 ? 'tiene' : 'tienen'
                } parte diario. `
              : ''}
            El borrado quedó anotado en el historial de cada empleado.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button asChild variant="brand" className="min-h-10">
          <Link href={calendarHref}>
            <CalendarDays aria-hidden="true" />
            Ver en el calendario
          </Link>
        </Button>
        <Button type="button" variant="outline" className="min-h-10" onClick={onReset}>
          <RotateCcw aria-hidden="true" />
          Limpiar más días
        </Button>
      </div>
    </div>
  );
}
