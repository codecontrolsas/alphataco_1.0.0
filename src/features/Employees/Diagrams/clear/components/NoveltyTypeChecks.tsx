'use client';

import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { useId } from 'react';
import { NoveltyDot } from '../../load/components/NoveltyBadge';
import type { DiagramClearCatalog } from '../types';

interface NoveltyTypeChecksProps {
  options: DiagramClearCatalog['diagramTypes'];
  value: string[];
  onChange: (ids: string[]) => void;
}

/** Tipos de novedad con su color, para tildar uno o varios sin abrir un desplegable. */
export function NoveltyTypeChecks({ options, value, onChange }: NoveltyTypeChecksProps) {
  const groupId = useId();

  return (
    <ul
      aria-label="Tipos de novedad a limpiar"
      className={cn('grid grid-cols-1 gap-2 sm:grid-cols-2', options.length > 12 && 'max-h-80 overflow-y-auto pr-1')}
    >
      {options.map((option) => {
        const checked = value.includes(option.id);
        const inputId = `${groupId}-${option.id}`;
        return (
          <li key={option.id}>
            <label
              htmlFor={inputId}
              className={cn(
                'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors',
                checked ? 'border-brand bg-brand-subtle' : 'hover:bg-accent/50'
              )}
            >
              <Checkbox
                id={inputId}
                checked={checked}
                onCheckedChange={() =>
                  onChange(checked ? value.filter((id) => id !== option.id) : [...value, option.id])
                }
              />
              <NoveltyDot color={option.color} />
              <span className="min-w-0 flex-1 truncate">{option.name ?? option.short_description}</span>
              {option.is_active ? (
                <span className="text-muted-foreground font-mono text-xs">{option.short_description}</span>
              ) : (
                <span className="text-muted-foreground text-xs">inactiva</span>
              )}
            </label>
          </li>
        );
      })}
    </ul>
  );
}
