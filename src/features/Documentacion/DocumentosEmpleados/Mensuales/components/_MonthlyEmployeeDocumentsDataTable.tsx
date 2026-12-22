'use client';

import { DocumentsDownloadDialog } from '@/features/Documentacion/lists-shared/DocumentsDownloadDialog';
import { commonDocumentExportFormatters } from '@/features/Documentacion/lists-shared/document-list-export';
import {
  isEmployeeColumn,
  recordExportSource,
  withoutResourceColumns,
  withoutResourceFilters,
} from '@/features/Documentacion/lists-shared/record-documents';
import { useDocumentListFacets } from '@/features/Documentacion/lists-shared/use-document-list-table';
import { DataTable } from '@/shared/components/common/DataTable/DataTable';
import {
  type DataTableFacetedFilterConfig,
  type DataTableSearchParams,
} from '@/shared/components/common/DataTable/types';
import { useServerTableView } from '@/shared/components/common/DataTable/useServerTableView';
import { unwrapExportResult } from '@/shared/lib/export-result';
import { employeeLabel } from '@/shared/lib/resource-labels';
import { useCallback, useMemo } from 'react';
import {
  getAllMonthlyEmployeeDocumentsForExport,
  getMonthlyEmployeeDocumentsPaginated,
  getMonthlyEmployeeDocumentsSingleFacet,
  type MonthlyEmployeeDocumentListItem,
} from '../actions.server';
import { HIDDEN_COLUMNS_BY_DEFAULT, columns } from '../columns';

interface Props {
  data: MonthlyEmployeeDocumentListItem[];
  totalRows: number;
  searchParams: DataTableSearchParams;
  tableId: string;
  initialColumnVisibility: Record<string, boolean>;
  initialFilterVisibility: Record<string, boolean>;
  employeeId?: string;
}

const DEFAULT_VISIBLE_FILTER_IDS = ['state', 'employee', 'fileNumber', 'documentType'];

// Ficha: sin las columnas del recurso y con sus propios filtros visibles.
const RECORD_COLUMNS = withoutResourceColumns(columns, isEmployeeColumn);
const RECORD_VISIBLE_FILTER_IDS = ['state', 'documentType'];

export function _MonthlyEmployeeDocumentsDataTable({
  data,
  totalRows,
  searchParams,
  tableId,
  initialColumnVisibility,
  initialFilterVisibility,
  employeeId,
}: Props) {
  const { makeStateFetchFacet, makeFkFetchFacet, makeBooleanFetchFacet } = useDocumentListFacets(
    getMonthlyEmployeeDocumentsSingleFacet,
    employeeId
  );

  const tableQueryFn = useCallback(
    (params: DataTableSearchParams) => getMonthlyEmployeeDocumentsPaginated(params, employeeId),
    [employeeId]
  );

  const allFilters: DataTableFacetedFilterConfig[] = useMemo(
    () => [
      { columnId: 'state', title: 'Estado', fetchFacet: makeStateFetchFacet() },
      {
        columnId: 'employee',
        title: 'Empleado',
        type: 'text' as const,
        placeholder: 'Buscar por nombre o apellido...',
      },
      // Legajo (coincidencia exacta — filtro separado del empleado)
      {
        columnId: 'fileNumber',
        title: 'Legajo',
        type: 'text' as const,
        placeholder: 'Ingrese el legajo completo...',
      },
      {
        columnId: 'documentType',
        title: 'Tipo de Documento',
        fetchFacet: makeFkFetchFacet('documentType', 'Sin tipo'),
      },
      {
        columnId: 'mandatory',
        title: 'Mandatorio',
        fetchFacet: makeBooleanFetchFacet('mandatory', 'Mandatorio', 'No Mandatorio'),
      },
      {
        columnId: 'multiresource',
        title: 'Multirecurso',
        fetchFacet: makeBooleanFetchFacet('multiresource', 'Multirecurso', 'No Multirecurso'),
      },
      // Afectación / Contractor (M:M)
      { columnId: 'contractor', title: 'Afectado a', fetchFacet: makeFkFetchFacet('contractor', 'Sin afectar') },
      { columnId: 'created_at', title: 'Subido el', type: 'dateRange' as const },
      {
        columnId: 'period',
        title: 'Período',
        type: 'text' as const,
        placeholder: 'Buscar por período...',
      },
      {
        columnId: 'deny_reason',
        title: 'Motivo de rechazo',
        type: 'text' as const,
        placeholder: 'Buscar por motivo...',
      },
    ],
    [makeStateFetchFacet, makeFkFetchFacet, makeBooleanFetchFacet]
  );

  const facetedFilters = useMemo(
    () => (employeeId ? withoutResourceFilters(allFilters, isEmployeeColumn) : allFilters),
    [allFilters, employeeId]
  );

  // Parámetros vigentes (para exportar con los filtros activos) y props comunes de la tabla.
  const { currentParams, tableProps } = useServerTableView({
    searchParams,
    tableId,
    hiddenColumnsByDefault: HIDDEN_COLUMNS_BY_DEFAULT,
    defaultVisibleFilters: employeeId ? RECORD_VISIBLE_FILTER_IDS : DEFAULT_VISIBLE_FILTER_IDS,
    facetedFilters,
    initialColumnVisibility,
    savedFilterVisibility: initialFilterVisibility,
  });

  // Export sin paginar: la action devuelve el mensaje si se pasa del tope de filas.
  const fetchAllRows = useCallback(
    async () => unwrapExportResult(await getAllMonthlyEmployeeDocumentsForExport(currentParams, employeeId)),
    [currentParams, employeeId]
  );

  const exportOptions = {
    filename: 'documentos-mensuales-empleados',
    title: 'Listado de Documentos Mensuales de Empleados',
    sheetName: 'Documentos Mensuales',
  };
  const exportSource = employeeId
    ? recordExportSource(exportOptions, fetchAllRows, (row) =>
        row.employees ? employeeLabel(row.employees) : 'Empleado'
      )
    : { options: exportOptions, fetchAllData: fetchAllRows };

  return (
    <DataTable
      {...tableProps}
      columns={employeeId ? RECORD_COLUMNS : columns}
      data={data}
      totalRows={totalRows}
      // Client-side navigation: fetch instantáneo via React Query, sin router.push
      queryFn={tableQueryFn}
      queryKey={['monthly-employee-documents', employeeId ?? '']}
      queryStaleTimeMs={5_000}
      searchPlaceholder={employeeId ? 'Buscar documento' : 'Legajo, empleado o documento'}
      pageScroll={Boolean(employeeId)}
      showSearch
      mobileCards
      emptyMessage="No hay documentos mensuales de empleados registrados"
      data-testid="monthly-employee-documents-table"
      toolbarActions={
        <DocumentsDownloadDialog
          queryKey={['employee-monthly-docs-download', employeeId ?? '', currentParams]}
          fetchRows={fetchAllRows}
          getResourceLabel={(row) =>
            row.employees ? `${row.employees.lastname} ${row.employees.firstname}` : 'Empleado'
          }
          getFileResourceName={(row) =>
            row.employees ? `${row.employees.lastname}_${row.employees.firstname}` : 'Empleado'
          }
          zipFileName="documentos-mensuales.zip"
        />
      }
      exportConfig={{
        ...exportSource,
        formatters: {
          ...commonDocumentExportFormatters(),
          employee: (val) => String(val ?? ''),
          fileNumber: (val) => String(val ?? ''),
          documentType: (val) => String(val ?? ''),
          contractor: (val) => String(val ?? ''),
          period: (val) => String(val ?? '-'),
        },
      }}
    />
  );
}
