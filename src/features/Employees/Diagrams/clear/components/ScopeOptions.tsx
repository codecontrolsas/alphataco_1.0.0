'use client';

import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useId } from 'react';

interface ScopeOptionsProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
  ariaLabel: string;
}

/** Alcance de un criterio (todos o solo algunos): radios, para que «todos» sea siempre una elección a la vista. */
export function ScopeOptions<T extends string>({ value, onChange, options, ariaLabel }: ScopeOptionsProps<T>) {
  const groupId = useId();

  return (
    <RadioGroup
      value={value}
      onValueChange={(next) => onChange(next as T)}
      aria-label={ariaLabel}
      className="flex flex-col gap-x-6 gap-y-0 sm:flex-row sm:flex-wrap"
    >
      {options.map((option) => (
        <label
          key={option.value}
          htmlFor={`${groupId}-${option.value}`}
          className="flex min-h-10 cursor-pointer items-center gap-2 text-sm"
        >
          <RadioGroupItem value={option.value} id={`${groupId}-${option.value}`} />
          {option.label}
        </label>
      ))}
    </RadioGroup>
  );
}
