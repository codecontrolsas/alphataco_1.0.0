import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { StepKey, WizardStep } from '../../lib/steps';

export interface SummaryRow {
  step: StepKey;
  label: string;
  value: string | null;
  detail?: string | null;
}

interface RequestSummaryPanelProps {
  steps: WizardStep[];
  currentStep: number;
  rows: SummaryRow[];
  onGoToStep: (index: number) => void;
}

/**
 * Resumen lateral del pedido: lo que ya se eligió, a la vista mientras se completa el resto.
 * Cada dato de un paso ya hecho tiene "Cambiar" para volver a ese paso.
 */
export function RequestSummaryPanel({ steps, currentStep, rows, onGoToStep }: RequestSummaryPanelProps) {
  const visibleRows = rows.filter((row) => steps.some((step) => step.key === row.step));

  return (
    <Card className="hidden h-fit gap-0 p-0 lg:sticky lg:top-4 lg:flex">
      <h3 className="px-5 pt-5 pb-3 text-sm font-semibold">Resumen del pedido</h3>
      <dl className="divide-y border-t">
        {visibleRows.map((row) => {
          const index = steps.findIndex((step) => step.key === row.step);
          const isDone = index < currentStep;
          const isCurrent = index === currentStep;
          return (
            <div key={row.step} className={cn('flex items-start gap-3 px-5 py-3', isCurrent && 'bg-primary/5')}>
              <div className="min-w-0 flex-1">
                <dt className="text-muted-foreground text-xs">{row.label}</dt>
                <dd className={cn('text-sm break-words', row.value ? 'font-medium' : 'text-muted-foreground')}>
                  {row.value ?? (isCurrent ? 'Eligiendo…' : 'Sin elegir')}
                </dd>
                {row.value && row.detail && <dd className="text-muted-foreground text-xs break-words">{row.detail}</dd>}
              </div>
              {isDone && (
                <button
                  type="button"
                  onClick={() => onGoToStep(index)}
                  className="text-primary focus-visible:ring-ring/50 -my-1 shrink-0 rounded-md px-2 py-1 text-xs font-medium outline-none hover:underline focus-visible:ring-[3px]"
                  aria-label={`Cambiar ${row.label.toLowerCase()}`}
                >
                  Cambiar
                </button>
              )}
            </div>
          );
        })}
      </dl>
    </Card>
  );
}
