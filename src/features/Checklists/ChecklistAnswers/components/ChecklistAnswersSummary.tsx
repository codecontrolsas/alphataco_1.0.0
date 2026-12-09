import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { formatArgentinaDateTime } from '@/shared/lib/argentina-time';
import { getChecklistAnswersSummary } from '../actions.server';

const nf = new Intl.NumberFormat('es-AR');

function Metric({ label, value, tone }: { label: string; value: string; tone?: 'ok' | 'danger' }) {
  return (
    <div className="bg-card min-w-0 px-5 py-3">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd
        className={cn(
          'text-base font-semibold break-words tabular-nums sm:text-lg',
          tone === 'ok' && 'text-ok-subtle-foreground',
          tone === 'danger' && 'text-danger-subtle-foreground'
        )}
      >
        {value}
      </dd>
    </div>
  );
}

/** Franja de métricas bajo la cabecera de la plantilla. */
export async function ChecklistAnswersSummary({ templateId }: { templateId: string }) {
  const summary = await getChecklistAnswersSummary(templateId);
  if (!summary) return null;
  return (
    <dl className="bg-border grid grid-cols-2 gap-px border-t sm:grid-cols-4">
      <Metric label="Respuestas" value={nf.format(summary.total)} />
      <Metric label="Aprobadas" value={nf.format(summary.passed)} tone={summary.passed > 0 ? 'ok' : undefined} />
      <Metric label="Fallidas" value={nf.format(summary.failed)} tone={summary.failed > 0 ? 'danger' : undefined} />
      <Metric
        label="Última respuesta"
        value={summary.lastAt ? formatArgentinaDateTime(summary.lastAt) : 'Sin respuestas'}
      />
    </dl>
  );
}

export function ChecklistAnswersSummarySkeleton() {
  return (
    <div className="grid grid-cols-2 border-t sm:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="space-y-1.5 px-5 py-3">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-6 w-14" />
        </div>
      ))}
    </div>
  );
}
