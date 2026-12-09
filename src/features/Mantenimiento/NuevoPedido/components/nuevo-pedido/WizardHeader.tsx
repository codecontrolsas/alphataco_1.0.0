import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Check, Wrench } from 'lucide-react';
import type { WizardStep } from '../../lib/steps';

interface WizardHeaderProps {
  steps: WizardStep[];
  currentStep: number;
  /** "Equipo" o "Equipamiento", ya elegido; null mientras no se elige */
  subtitle: string;
  onGoToStep: (index: number) => void;
}

/**
 * Encabezado del asistente: título y recorrido horizontal de pasos.
 * Los pasos ya hechos son botones para volver; los siguientes solo se muestran.
 */
export function WizardHeader({ steps, currentStep, subtitle, onGoToStep }: WizardHeaderProps) {
  const current = steps[currentStep];

  return (
    <Card className="min-w-0 gap-0 p-0 lg:col-span-2">
      <div className="flex items-center gap-3 px-5 pt-5 pb-4">
        <span className="bg-primary/10 text-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
          <Wrench aria-hidden="true" className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg leading-tight font-semibold">Solicitud al taller</h2>
          <p className="text-muted-foreground text-sm text-pretty">{subtitle}</p>
        </div>
        <p className="text-muted-foreground ml-auto shrink-0 text-sm tabular-nums" aria-live="polite">
          Paso {currentStep + 1} de {steps.length}
          <span className="sr-only">: {current?.title}</span>
        </p>
      </div>

      <nav aria-label="Pasos del pedido" className="min-w-0 border-t px-5 py-3">
        <ol className="relative flex min-w-0 items-center gap-1 overflow-x-auto">
          {steps.map((step, index) => {
            const isDone = index < currentStep;
            const isCurrent = index === currentStep;
            const content = (
              <>
                <span
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
                    isDone && 'bg-primary text-primary-foreground',
                    isCurrent && 'ring-primary text-primary ring-2 ring-inset',
                    !isDone && !isCurrent && 'bg-muted text-muted-foreground'
                  )}
                >
                  {isDone ? <Check aria-hidden="true" className="h-3.5 w-3.5" /> : index + 1}
                </span>
                {/* En móvil solo se lee el nombre del paso actual */}
                <span
                  className={cn(
                    'text-sm whitespace-nowrap',
                    isCurrent ? 'font-medium' : 'text-muted-foreground max-sm:sr-only'
                  )}
                >
                  {step.title}
                  {isDone && <span className="sr-only"> (hecho)</span>}
                </span>
              </>
            );

            return (
              <li key={step.key} className="flex shrink-0 items-center gap-1">
                {index > 0 && (
                  <span
                    aria-hidden="true"
                    className={cn('h-px w-4 sm:w-6', index <= currentStep ? 'bg-primary' : 'bg-border')}
                  />
                )}
                {isDone ? (
                  <button
                    type="button"
                    onClick={() => onGoToStep(index)}
                    className="hover:bg-muted focus-visible:ring-ring/50 flex min-h-9 items-center gap-2 rounded-full py-1 pr-2.5 pl-1 outline-none focus-visible:ring-[3px]"
                  >
                    {content}
                  </button>
                ) : (
                  <span
                    aria-current={isCurrent ? 'step' : undefined}
                    className={cn(
                      'flex min-h-9 items-center gap-2 rounded-full py-1 pr-2.5 pl-1',
                      isCurrent && 'bg-primary/5'
                    )}
                  >
                    {content}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </Card>
  );
}
