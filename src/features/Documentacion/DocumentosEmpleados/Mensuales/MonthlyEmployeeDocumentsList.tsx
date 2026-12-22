import { Card, CardContent } from '@/components/ui/card';
import { RECORD_TABLE_IDS } from '@/features/Documentacion/lists-shared/record-documents';
import { DocumentStateMetricsSection } from '@/features/Documentacion/shared/components/DocumentStateMetricsSection';
import { getTablePreferences } from '@/shared/actions/table-preferences';
import { stripPrefixFromSearchParams } from '@/shared/components/common/DataTable/helpers';
import type { DataTableSearchParams } from '@/shared/components/common/DataTable/types';
import { getMonthlyEmployeeDocumentsPaginated } from './actions.server';
import { _MonthlyEmployeeDocumentsDataTable } from './components/_MonthlyEmployeeDocumentsDataTable';
import { getMonthlyEmployeeDocumentStateCounts } from './metrics.server';

// ============================================================================
// CONSTANTS
// ============================================================================

export const TABLE_ID = 'monthly-employee-documents';

// ============================================================================
// TYPES
// ============================================================================

interface MonthlyEmployeeDocumentsListProps {
  searchParams: Record<string, string | string[] | undefined>;
  employeeId?: string;
}

// ============================================================================
// SERVER COMPONENT
// ============================================================================

export async function MonthlyEmployeeDocumentsList({ searchParams, employeeId }: MonthlyEmployeeDocumentsListProps) {
  // La ficha tiene su propio id (preferencias y params de URL separados del listado general).
  const tableId = employeeId ? RECORD_TABLE_IDS.employeeMonthly : TABLE_ID;
  // Extraer solo los params de esta tabla (quitar prefijo)
  const tableParams = stripPrefixFromSearchParams(searchParams as DataTableSearchParams, tableId);

  // Las tarjetas arrancan YA, en paralelo con la tabla (si no, su consulta esperaría a que la tabla resuelva).
  const counts = employeeId ? undefined : getMonthlyEmployeeDocumentStateCounts();
  // Si la tabla falla antes de que se lean las tarjetas, el rechazo no queda sin manejar (la sección ya lo atrapa al leerlo).
  void counts?.catch(() => undefined);
  const [{ data, total }, preferences] = await Promise.all([
    getMonthlyEmployeeDocumentsPaginated(tableParams, employeeId),
    getTablePreferences(tableId),
  ]);

  return (
    <div className="space-y-6">
      {/* Embebida en la ficha de un empleado (employeeId) no se muestran las tarjetas. */}
      {counts && <DocumentStateMetricsSection tableId={TABLE_ID} counts={counts} />}

      <Card>
        <CardContent>
          <_MonthlyEmployeeDocumentsDataTable
            data={data}
            totalRows={total}
            searchParams={tableParams}
            tableId={tableId}
            initialColumnVisibility={preferences.columnVisibility ?? {}}
            initialFilterVisibility={preferences.filterVisibility ?? {}}
            employeeId={employeeId}
          />
        </CardContent>
      </Card>
    </div>
  );
}
