'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/shared/components/common/DataTable/DataTable';
import { titled } from '@/shared/components/common/DataTable/column-helpers';
import {
  inMemoryDateSortingFn,
  inMemoryFacetedFilterFn,
  inMemoryTextFilterFn,
} from '@/shared/components/common/DataTable/in-memory';
import { type DataTableFacetedFilterConfig } from '@/shared/components/common/DataTable/types';
import { formatArgentinaDay } from '@/shared/lib/argentina-time';
import type { ColumnDef } from '@tanstack/react-table';
import { Check, X } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import type { PreventiveProgramCatalog, PreventiveProgramRow } from './actions/preventiveProgramActions';
import { PROGRAM_TARGET_LABELS, type ProgramTarget } from './schemas/preventive-programs';

type Row = PreventiveProgramRow & Record<string, unknown>;
type Catalog = Pick<PreventiveProgramCatalog, 'repairTypes' | 'groups'>;

interface PreventiveProgramsTableProps {
  programs: PreventiveProgramRow[];
  catalog: Catalog;
  onEdit: (program: PreventiveProgramRow) => void;
  canEdit: boolean;
  toolbarActions?: ReactNode;
}

const DEFAULT_VISIBLE_FILTERS = ['name', 'applies_to', 'is_active'];
const HIDDEN_COLUMNS = ['description', 'created_at'];

function targetLabel(value: string): string {
  return PROGRAM_TARGET_LABELS[value as ProgramTarget] ?? value;
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

function contentNames(row: PreventiveProgramRow, catalog: Catalog): string[] {
  const groups = new Map(catalog.groups.map((g) => [g.id, g.name]));
  const types = new Map(catalog.repairTypes.map((t) => [t.id, t.name]));
  return row.items
    .map((item) =>
      item.group_id ? groups.get(item.group_id) : item.repair_type_id ? types.get(item.repair_type_id) : null
    )
    .filter((name): name is string => !!name);
}

function getColumns(
  catalog: Catalog,
  onEdit: PreventiveProgramsTableProps['onEdit'],
  canEdit: boolean
): ColumnDef<Row>[] {
  const columns: ColumnDef<Row>[] = [
    {
      id: 'name',
      accessorKey: 'name',
      ...titled('Programa'),
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      filterFn: inMemoryTextFilterFn,
    },
    {
      id: 'applies_to',
      accessorFn: (row) => targetLabel(row.applies_to),
      ...titled('Se pide para'),
      cell: ({ row }) => <span>{targetLabel(row.original.applies_to)}</span>,
      filterFn: inMemoryFacetedFilterFn,
    },
    {
      id: 'content',
      accessorFn: (row) => contentNames(row, catalog).join(', '),
      ...titled('Contenido'),
      cell: ({ row }) => {
        const groups = row.original.items.filter((item) => item.group_id).length;
        const tasks = row.original.items.length - groups;
        const names = contentNames(row.original, catalog);
        return (
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="tabular-nums">
              {[groups ? plural(groups, 'grupo', 'grupos') : null, tasks ? plural(tasks, 'tarea', 'tareas') : null]
                .filter(Boolean)
                .join(' · ')}
            </span>
            {names.length ? (
              <span className="max-w-[32ch] truncate text-xs text-muted-foreground" title={names.join(', ')}>
                {names.join(', ')}
              </span>
            ) : null}
          </div>
        );
      },
      filterFn: inMemoryTextFilterFn,
    },
    {
      id: 'used',
      accessorFn: (row) => row._count.maintenance_requests,
      ...titled('Pedidos'),
      cell: ({ row }) => <span className="tabular-nums">{row.original._count.maintenance_requests}</span>,
      filterFn: inMemoryTextFilterFn,
    },
    {
      id: 'description',
      accessorKey: 'description',
      ...titled('Descripción'),
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.description || '-'}</span>,
      filterFn: inMemoryTextFilterFn,
    },
    {
      id: 'is_active',
      accessorFn: (row) => (row.is_active ? 'Activo' : 'Inactivo'),
      ...titled('Estado'),
      cell: ({ row }) => (
        <Badge variant={row.original.is_active ? 'success' : 'default'}>
          {row.original.is_active ? (
            <Check aria-hidden="true" className="mr-1 h-3 w-3" />
          ) : (
            <X aria-hidden="true" className="mr-1 h-3 w-3" />
          )}
          {row.original.is_active ? 'Activo' : 'Inactivo'}
        </Badge>
      ),
      filterFn: inMemoryFacetedFilterFn,
    },
    {
      id: 'created_at',
      accessorFn: (row) => formatArgentinaDay(row.created_at),
      ...titled('Creado'),
      cell: ({ row }) => <span className="tabular-nums">{formatArgentinaDay(row.original.created_at)}</span>,
      sortingFn: inMemoryDateSortingFn,
    },
  ];

  if (canEdit) {
    columns.push({
      id: 'actions',
      header: 'Acciones',
      meta: { excludeFromExport: true, title: 'Acciones' },
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => (
        <Button type="button" size="sm" variant="link" onClick={() => onEdit(row.original)}>
          Editar
        </Button>
      ),
    });
  }
  return columns;
}

export default function PreventiveProgramsTable({
  programs,
  catalog,
  onEdit,
  canEdit,
  toolbarActions,
}: PreventiveProgramsTableProps) {
  const rows = programs as Row[];
  const columns = useMemo(() => getColumns(catalog, onEdit, canEdit), [catalog, onEdit, canEdit]);

  const facetedFilters = useMemo<DataTableFacetedFilterConfig[]>(
    () => [
      { columnId: 'name', title: 'Programa', type: 'text' },
      {
        columnId: 'applies_to',
        title: 'Se pide para',
        options: Object.values(PROGRAM_TARGET_LABELS).map((label) => ({ label, value: label })),
      },
      {
        columnId: 'is_active',
        title: 'Estado',
        options: [
          { label: 'Activo', value: 'Activo', icon: Check },
          { label: 'Inactivo', value: 'Inactivo', icon: X },
        ],
      },
      { columnId: 'content', title: 'Contenido', type: 'text' },
      { columnId: 'used', title: 'Pedidos', type: 'text' },
      { columnId: 'description', title: 'Descripción', type: 'text' },
    ],
    []
  );

  const initialColumnVisibility = useMemo(() => Object.fromEntries(HIDDEN_COLUMNS.map((id) => [id, false])), []);
  const initialFilterVisibility = useMemo(
    () => Object.fromEntries(facetedFilters.map((f) => [f.columnId, DEFAULT_VISIBLE_FILTERS.includes(f.columnId)])),
    [facetedFilters]
  );

  return (
    <DataTable
      columns={columns}
      data={rows}
      totalRows={rows.length}
      searchParams={{}}
      inMemory
      toolbarActions={toolbarActions}
      tableId="preventive-programs-table"
      loadSavedPageSize
      paramNamespace="preventive-programs-table"
      facetedFilters={facetedFilters}
      initialColumnVisibility={initialColumnVisibility}
      initialFilterVisibility={initialFilterVisibility}
      searchPlaceholder="Buscar programa…"
      showFilterToggle
      emptyMessage="Todavía no hay programas preventivos"
    />
  );
}
