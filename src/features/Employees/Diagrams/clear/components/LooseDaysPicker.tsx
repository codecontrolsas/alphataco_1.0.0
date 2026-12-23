'use client';

import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { useIsMobile } from '@/shared/hooks/use-mobile';
import { X } from 'lucide-react';
import moment from 'moment';
import { dateToIsoDay } from '../../lib/massive-ranges';
import { CLEAR_MAX_LOOSE_DAYS } from '../lib/clear-limits';

interface LooseDaysPickerProps {
  value: Date[];
  onChange: (days: Date[]) => void;
}

/** Calendario a la vista para marcar días sueltos con un clic cada uno, y los marcados como chips para quitarlos. */
export function LooseDaysPicker({ value, onChange }: LooseDaysPickerProps) {
  const isMobile = useIsMobile();
  const sorted = [...value].sort((a, b) => a.getTime() - b.getTime());

  return (
    <div className="flex flex-col gap-3">
      <div className="flex w-full justify-center rounded-lg border sm:w-fit">
        <Calendar
          mode="multiple"
          className="bg-transparent"
          numberOfMonths={isMobile ? 1 : 2}
          showOutsideDays={false}
          selected={value}
          onSelect={(days) => onChange(days ?? [])}
        />
      </div>

      {sorted.length > 0 ? (
        <ul aria-label="Días marcados" className="flex max-h-32 flex-wrap gap-2 overflow-y-auto">
          {sorted.map((day) => {
            const label = moment(day).format('DD/MM/YYYY');
            return (
              <li
                key={dateToIsoDay(day)}
                className="bg-secondary text-secondary-foreground flex items-center gap-1 rounded-full py-1 pr-1 pl-3 text-xs tabular-nums"
              >
                {label}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="rounded-full"
                  onClick={() => onChange(value.filter((other) => other.getTime() !== day.getTime()))}
                  aria-label={`Quitar el ${label}`}
                >
                  <X aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="flex min-h-8 flex-wrap items-center gap-2">
        <p className="text-muted-foreground text-xs tabular-nums" aria-live="polite">
          {sorted.length} {sorted.length === 1 ? 'día marcado' : 'días marcados'} · máximo {CLEAR_MAX_LOOSE_DAYS}
        </p>
        {sorted.length > 1 ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange([])}>
            Desmarcar todos
          </Button>
        ) : null}
      </div>
    </div>
  );
}
