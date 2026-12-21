import type { DataTableFacetedFilterConfig } from '@/shared/components/common/DataTable/types';
import type { ExcelExportOptions } from '@/shared/lib/excel-export';
import type { ColumnDef } from '@tanstack/react-table';

/**
 * Las 4 listas de documentos embebidas en la ficha de UN empleado/equipo: sin lo que describe al recurso
 * (es igual en todas las filas) y con preferencias y params de URL propios, separados del listado general.
 */
export const RECORD_TABLE_IDS = {
  employeePermanent: 'record-employee-permanent-docs',
  employeeMonthly: 'record-employee-monthly-docs',
  equipmentPermanent: 'record-equipment-permanent-docs',
  equipmentMonthly: 'record-equipment-monthly-docs',
} as const;

const EMPLOYEE_COLUMN_IDS = new Set(['employee', 'fileNumber', 'contractor']);
const EQUIPMENT_COLUMN_IDS = new Set(['vehicle', 'equipment', 'contractor', 'serie']);

export const isEmployeeColumn = (id: string) => EMPLOYEE_COLUMN_IDS.has(id);
export const isEquipmentColumn = (id: string) => EQUIPMENT_COLUMN_IDS.has(id) || id.startsWith('vehicle_');

/** Quita las columnas del recurso (de la tabla, el selector de columnas y el Excel). */
export function withoutResourceColumns<TData>(
  columns: ColumnDef<TData>[],
  isResourceColumn: (id: string) => boolean
): ColumnDef<TData>[] {
  return columns.filter(
    (column) => !isResourceColumn(column.id ?? String((column as { accessorKey?: string }).accessorKey ?? ''))
  );
}

/** Quita los filtros de esas mismas columnas. */
export function withoutResourceFilters(
  filters: DataTableFacetedFilterConfig[],
  isResourceColumn: (id: string) => boolean
): DataTableFacetedFilterConfig[] {
  return filters.filter((filter) => !isResourceColumn(filter.columnId));
}

/**
 * Export de la ficha: como el Excel ya no lleva las columnas de identidad, pone de quién es en el título y
 * en el nombre del archivo. El rótulo sale de las filas exportadas; sin filas queda el título genérico.
 */
export function recordExportSource<Row>(
  options: ExcelExportOptions,
  fetchRows: () => Promise<Row[]>,
  getRecordLabel: (row: Row) => string
) {
  const recordOptions: ExcelExportOptions = { ...options };
  return {
    // El botón de export lee `options` después de `fetchAllData`.
    options: recordOptions,
    fetchAllData: async () => {
      const rows = await fetchRows();
      if (rows.length > 0) {
        const label = getRecordLabel(rows[0]);
        const fileLabel = label
          .replace(/[\\/:*?"<>|[\]—]/g, '')
          .trim()
          .replace(/\s+/g, '_');
        recordOptions.title = `${options.title} - ${label}`;
        recordOptions.filename = `${options.filename}-${fileLabel}`;
      }
      return rows;
    },
  };
}
