'use client';

import { cn } from '@/lib/utils';
import { useDataTableFilter } from '@/shared/components/common/DataTable/useDataTableFilter';
import { MetricCard, type MetricTone } from '@/shared/components/common/MetricCard';

export type DocumentStateCounts = Partial<
  Record<'aprobado' | 'presentado' | 'pendiente' | 'vencido' | 'rechazado', number>
>;

interface DocumentStateMetricsProps {
  /** Mismo `tableId` que la tabla: de ahí sale el prefijo de sus params en la URL. */
  tableId: string;
  counts: DocumentStateCounts;
}

/** Una tarjeta por estado. Las que piden acción se tiñen. «En revisión» solo aparece con el control documental encendido. */
const STATES: { state: keyof DocumentStateCounts; label: string; hint: string; tone: MetricTone }[] = [
  { state: 'aprobado', label: 'Aprobados', hint: 'Cargados y vigentes', tone: 'ok' },
  { state: 'presentado', label: 'En revisión', hint: 'Falta que apruebe algún cliente', tone: 'brand' },
  { state: 'pendiente', label: 'Faltantes', hint: 'Sin cargar', tone: 'default' },
  { state: 'vencido', label: 'Vencidos', hint: 'Hay que renovarlos', tone: 'warn' },
  { state: 'rechazado', label: 'Rechazados', hint: 'Hay que volver a subirlos', tone: 'danger' },
];

/** Tarjetas de un listado de documentos. Cada una aplica su estado como filtro de la columna `state`. */
export function DocumentStateMetrics({ tableId, counts }: DocumentStateMetricsProps) {
  const states = STATES.filter((item) => item.state !== 'presentado' || (counts.presentado ?? 0) > 0);
  const [stateFilter, setStateFilter] = useDataTableFilter(tableId, 'state');

  return (
    <div
      className={cn('grid grid-cols-2 gap-4', states.length === 5 ? 'md:grid-cols-3 xl:grid-cols-5' : 'xl:grid-cols-4')}
      role="group"
      aria-label="Documentos por estado"
    >
      {states.map((item) => (
        <MetricCard
          key={item.state}
          label={item.label}
          value={counts[item.state] ?? 0}
          hint={item.hint}
          tone={item.tone}
          pressed={stateFilter === item.state}
          onSelect={() => setStateFilter(stateFilter === item.state ? null : item.state)}
        />
      ))}
    </div>
  );
}
