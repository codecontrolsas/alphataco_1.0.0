'use client';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { ReviewTarget } from '@/features/Documentacion/ControlDocumental/components/_CustomerReviewSheet';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { fitStatusLabel, type FitCell } from '../lib/customer-fit';
import { cellIssues, conditionText } from '../utils/issue-text';
import { FitStatusBadge } from './FitStatusBadge';

// Solo se descarga al abrir la primera revisión.
const CustomerReviewSheet = dynamic(() =>
  import('@/features/Documentacion/ControlDocumental/components/_CustomerReviewSheet').then(
    (m) => m.CustomerReviewSheet
  )
);

const TRIGGER_CLASS = 'focus-visible:ring-ring cursor-pointer rounded-full outline-none focus-visible:ring-2';

interface FitCellDetailProps {
  cell: FitCell;
  typeNames: Record<string, string>;
  label: string;
  /** Con control documental y permiso: tocarlo abre la revisión de los documentos para ese cliente. */
  review?: ReviewTarget;
}

/** Estado del recurso frente a un cliente. Al tocarlo se ve qué hay que resolver o, con control documental, se revisa. */
export function FitCellDetail({ cell, typeNames, label, review }: FitCellDetailProps) {
  const [open, setOpen] = useState(false);
  // Una vez abierto queda montado, para que el cierre se anime y el foco vuelva a la celda.
  const [mounted, setMounted] = useState(false);

  if (review) {
    return (
      <>
        <button
          type="button"
          className={TRIGGER_CLASS}
          aria-label={`${label}: ${fitStatusLabel(cell.s)}, revisar documentos`}
          onClick={() => {
            setMounted(true);
            setOpen(true);
          }}
        >
          <FitStatusBadge status={cell.s} />
        </button>
        {mounted && (
          <CustomerReviewSheet
            {...review}
            open={open}
            onOpenChange={setOpen}
            label={label}
            notice={cell.o ? conditionText(cell.o) : undefined}
          />
        )}
      </>
    );
  }

  const issues = cellIssues(cell, typeNames);
  if (issues.length === 0) return <FitStatusBadge status={cell.s} />;
  return (
    <Popover>
      <PopoverTrigger className={TRIGGER_CLASS} aria-label={`${label}: ${fitStatusLabel(cell.s)}, ver detalle`}>
        <FitStatusBadge status={cell.s} />
      </PopoverTrigger>
      <PopoverContent className="w-80 text-sm" align="start">
        <p className="mb-2 font-medium">{label}</p>
        <ul className="space-y-1">
          {issues.map((text) => (
            <li key={text} className="text-muted-foreground">
              {text}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
