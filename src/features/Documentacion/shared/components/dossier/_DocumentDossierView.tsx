'use client';

import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { SectionCard } from '@/shared/components/common/SectionCard';
import { StateBlock } from '@/shared/components/common/StateBlock';
import {
  FileText,
  HardHat,
  IdCard,
  Landmark,
  Search,
  SearchX,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { countsForDossier, dossierFilterOf, type DossierFilter, type DossierRow } from '../../compliance/dossier';
import { summarizeDocumentRows } from '../../compliance/summary';
import { DOCUMENT_CATEGORIES, DOCUMENT_CATEGORY_LABELS, type DocumentCategory } from '../../lib/document-categories';
import { DOCUMENT_STATUS_UI, documentStatusFromSummary } from '../../lib/document-status-ui';
import { ComplianceRing } from './ComplianceRing';
import { DossierRowItem } from './DossierRowItem';

const CATEGORY_ICONS: Record<DocumentCategory, LucideIcon> = {
  identity: IdCard,
  insurance: ShieldCheck,
  technical: Wrench,
  social_security: Landmark,
  safety: HardHat,
  other: FileText,
};

const FILTERS: ReadonlyArray<{ value: DossierFilter; label: string; dot: string }> = [
  { value: 'missing', label: 'Faltantes', dot: 'bg-danger' },
  { value: 'overdue', label: 'Vencidos', dot: 'bg-danger' },
  { value: 'rejected', label: 'Rechazados', dot: 'bg-danger' },
  { value: 'inReview', label: 'En revisión', dot: 'bg-info' },
  { value: 'expiringSoon', label: 'Vencen pronto', dot: 'bg-warn' },
  { value: 'ok', label: 'Al día', dot: 'bg-ok' },
];

/** Dentro de un bloque, primero lo que pide acción. */
const FILTER_ORDER = FILTERS.map((f) => f.value);

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function byUrgency(a: DossierRow, b: DossierRow): number {
  return (
    FILTER_ORDER.indexOf(dossierFilterOf(a)) - FILTER_ORDER.indexOf(dossierFilterOf(b)) || a.name.localeCompare(b.name)
  );
}

interface DocumentDossierViewProps {
  kind: 'Persona' | 'Equipos';
  resourceId: string;
  rows: DossierRow[];
  partial: boolean;
}

export function _DocumentDossierView({ kind, resourceId, rows, partial }: DocumentDossierViewProps) {
  const [filter, setFilter] = useState<DossierFilter | null>(null);
  const [query, setQuery] = useState('');

  const required = rows.filter(countsForDossier).sort(byUrgency);
  const extra = rows
    .filter((row) => !countsForDossier(row))
    .sort((a, b) => Number(a.notApplicable) - Number(b.notApplicable) || a.name.localeCompare(b.name));
  const summary = summarizeDocumentRows(rows);
  const status = documentStatusFromSummary(summary);

  const needle = normalize(query.trim());
  const matches = (row: DossierRow) => !needle || normalize(row.name).includes(needle);
  // Si el estado filtrado se quedó sin documentos (se subió el último), el filtro deja de regir.
  const activeFilter = filter && summary[filter] > 0 ? filter : null;
  const visible = required.filter((row) => matches(row) && (!activeFilter || dossierFilterOf(row) === activeFilter));
  const visibleExtra = activeFilter ? [] : extra.filter(matches);

  const blocks = DOCUMENT_CATEGORIES.map((category) => ({
    category,
    rows: visible.filter((row) => row.category === category),
    total: summarizeDocumentRows(required.filter((row) => row.category === category)),
  })).filter((block) => block.rows.length > 0);

  if (rows.length === 0) {
    return (
      <SectionCard>
        <StateBlock
          variant="empty"
          title="No se le exige ningún documento"
          description="Los documentos obligatorios se definen en Configuración, en Tipos de documento."
        />
      </SectionCard>
    );
  }

  return (
    <div className="@container min-w-0 space-y-4">
      <SectionCard>
        <div className="flex flex-col gap-5 @lg:flex-row @lg:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-5">
            <ComplianceRing
              size="lg"
              valid={summary.valid}
              applicable={summary.applicable}
              tone={status ? DOCUMENT_STATUS_UI[status].tone : 'neutral'}
            />
            <div className="min-w-0 space-y-1">
              <h2 className="text-base font-semibold text-balance">
                {summary.applicable === 0
                  ? 'No tiene documentos obligatorios'
                  : `${summary.valid} de ${summary.applicable} obligatorios al día`}
              </h2>
              <p className="text-muted-foreground text-sm text-pretty">
                Cuentan los obligatorios aprobados y vigentes
                {required.some((row) => row.monthly) ? ', con los mensuales del período actual' : ''}.
                {partial ? ' Puede haber documentos que no tenés permiso para ver.' : ''}
              </p>
            </div>
          </div>
          <div className="relative w-full @lg:w-64">
            <Search
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar documento"
              aria-label="Buscar documento"
              className="pl-9"
            />
          </div>
        </div>

        {summary.applicable > 0 && (
          <div role="group" aria-label="Filtrar por estado" className="mt-5 flex flex-wrap gap-2">
            <FilterChip
              label="Todos"
              count={summary.applicable}
              pressed={activeFilter === null}
              onClick={() => setFilter(null)}
            />
            {FILTERS.filter(({ value }) => summary[value] > 0).map(({ value, label, dot }) => (
              <FilterChip
                key={value}
                label={label}
                dot={dot}
                count={summary[value]}
                pressed={activeFilter === value}
                onClick={() => setFilter(activeFilter === value ? null : value)}
              />
            ))}
          </div>
        )}
      </SectionCard>

      {blocks.map(({ category, rows: blockRows, total }) => {
        const Icon = CATEGORY_ICONS[category];
        return (
          <SectionCard
            key={category}
            flush
            title={
              <span className="flex items-center gap-2.5">
                <Icon className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{DOCUMENT_CATEGORY_LABELS[category]}</span>
              </span>
            }
            action={
              <span className="text-muted-foreground text-sm">
                <span
                  className={cn(
                    'font-mono font-semibold tabular-nums',
                    total.valid === total.applicable ? 'text-ok-subtle-foreground' : 'text-foreground'
                  )}
                >
                  {total.valid} de {total.applicable}
                </span>{' '}
                al día
              </span>
            }
          >
            <ul className="divide-y">
              {blockRows.map((row) => (
                <DossierRowItem key={row.id} kind={kind} resourceId={resourceId} row={row} />
              ))}
            </ul>
          </SectionCard>
        );
      })}

      {visibleExtra.length > 0 && (
        <SectionCard
          flush
          title="Otros documentos"
          description="Opcionales, reemplazados o que ya no aplican. No cuentan para el porcentaje."
        >
          <ul className="divide-y">
            {visibleExtra.map((row) => (
              <DossierRowItem key={row.id} kind={kind} resourceId={resourceId} row={row} />
            ))}
          </ul>
        </SectionCard>
      )}

      {blocks.length === 0 && visibleExtra.length === 0 && (
        <SectionCard>
          <StateBlock
            variant="empty"
            icon={SearchX}
            title="Ningún documento coincide"
            description="Probá con otro nombre o quitá el filtro de estado."
          />
        </SectionCard>
      )}
    </div>
  );
}

interface FilterChipProps {
  label: string;
  count: number;
  dot?: string;
  pressed: boolean;
  onClick: () => void;
}

function FilterChip({ label, count, dot, pressed, onClick }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'focus-visible:ring-ring/50 inline-flex min-h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium outline-none focus-visible:ring-[3px]',
        pressed
          ? 'border-transparent bg-brand-subtle text-brand-subtle-foreground'
          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
      )}
    >
      {dot && <span className={cn('size-2 rounded-full', dot)} aria-hidden="true" />}
      {label}
      <span className="font-mono tabular-nums">{count}</span>
    </button>
  );
}
