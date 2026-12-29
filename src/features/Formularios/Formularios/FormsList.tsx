import { Card, CardContent } from '@/components/ui/card';
import { getTablePreferences } from '@/shared/actions/table-preferences';
import type { DataTableSearchParams } from '@/shared/components/common/DataTable/types';
import { getTableParams } from '@/shared/lib/table-preferences.server';
import { getFormsPaginated } from './actions.server';
import { _FormsDataTable } from './components/_FormsDataTable';

// ============================================================================
// PROPS
// ============================================================================

interface Props {
  searchParams: DataTableSearchParams;
  permissionsMap: Record<string, boolean>;
  canConfigure: boolean;
}

// ============================================================================
// SERVER COMPONENT
// ============================================================================

const TABLE_ID = 'forms';

export async function FormsList({ searchParams, permissionsMap, canConfigure }: Props) {
  // Extraer solo los params de esta tabla (quitar prefijo del namespace)
  const tableParams = await getTableParams(searchParams, TABLE_ID);

  const [{ data, total }, preferences] = await Promise.all([
    getFormsPaginated(tableParams),
    getTablePreferences(TABLE_ID),
  ]);

  return (
    <Card>
      <CardContent>
        <_FormsDataTable
          data={data}
          totalRows={total}
          searchParams={tableParams}
          tableId={TABLE_ID}
          permissionsMap={permissionsMap}
          canConfigure={canConfigure}
          initialColumnVisibility={preferences.columnVisibility ?? {}}
          initialFilterVisibility={preferences.filterVisibility ?? {}}
        />
      </CardContent>
    </Card>
  );
}
