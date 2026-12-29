import { Card, CardContent } from '@/components/ui/card';
import { getTablePreferences } from '@/shared/actions/table-preferences';
import type { DataTableSearchParams } from '@/shared/components/common/DataTable/types';
import { getTableParams } from '@/shared/lib/table-preferences.server';
import { getAllDeliveriesPaginated } from './actions.server';
import _AllDeliveriesDataTable from './components/_AllDeliveriesDataTable';

// ============================================================================
// CONSTANTS
// ============================================================================

const TABLE_ID = 'all-deliveries';

// ============================================================================
// TYPES
// ============================================================================

interface AllDeliveriesListProps {
  searchParams: Record<string, string | string[] | undefined>;
}

// ============================================================================
// SERVER COMPONENT
// ============================================================================

export default async function AllDeliveriesList({ searchParams }: AllDeliveriesListProps) {
  // Extraer solo los params de esta tabla (quitar prefijo del namespace)
  const tableParams = await getTableParams(searchParams as DataTableSearchParams, TABLE_ID);

  // Facets se cargan lazy (on-demand al abrir cada popover) — no en SSR
  const [{ data, total }, preferences] = await Promise.all([
    getAllDeliveriesPaginated(tableParams),
    getTablePreferences(TABLE_ID),
  ]);

  return (
    <Card>
      <CardContent>
        <_AllDeliveriesDataTable
          data={data}
          totalRows={total}
          searchParams={tableParams}
          tableId={TABLE_ID}
          initialColumnVisibility={preferences.columnVisibility ?? {}}
          initialFilterVisibility={preferences.filterVisibility ?? {}}
        />
      </CardContent>
    </Card>
  );
}
