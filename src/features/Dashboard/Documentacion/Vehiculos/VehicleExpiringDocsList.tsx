import { canViewDashboard } from '@/features/Dashboard/lib/permissions.server';
import { DashboardNoPermission } from '@/features/Dashboard/shared/DashboardNoPermission';
import { getTablePreferences } from '@/shared/actions/table-preferences';
import type { DataTableSearchParams } from '@/shared/components/common/DataTable/types';
import { getTableParams } from '@/shared/lib/table-preferences.server';
import { _VehicleExpiringDocsDataTable } from './_VehicleExpiringDocsDataTable';
import { getVehicleExpiringDocsPaginated } from './actions.server';

// ============================================================================
// CONSTANTS
// ============================================================================

export const TABLE_ID = 'dashboard-equipment-expiring-docs';

// ============================================================================
// TYPES
// ============================================================================

interface Props {
  searchParams: Record<string, string | string[] | undefined>;
}

// ============================================================================
// SERVER COMPONENT
// ============================================================================

export async function VehicleExpiringDocsList({ searchParams }: Props) {
  if (!(await canViewDashboard('vehiculos'))) return <DashboardNoPermission />;

  // Extraer solo los params de esta tabla (quitar prefijo de namespace)
  const tableParams = await getTableParams(searchParams as DataTableSearchParams, TABLE_ID);

  const [{ data, total }, preferences] = await Promise.all([
    getVehicleExpiringDocsPaginated(tableParams),
    getTablePreferences(TABLE_ID),
  ]);

  return (
    <_VehicleExpiringDocsDataTable
      data={data}
      totalRows={total}
      searchParams={tableParams}
      tableId={TABLE_ID}
      initialColumnVisibility={preferences.columnVisibility ?? {}}
      initialFilterVisibility={preferences.filterVisibility ?? {}}
    />
  );
}
