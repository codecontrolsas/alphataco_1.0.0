import { Card, CardContent } from '@/components/ui/card';
import { getTablePreferences } from '@/shared/actions/table-preferences';
import type { DataTableSearchParams } from '@/shared/components/common/DataTable/types';
import { getTableParams } from '@/shared/lib/table-preferences.server';
import { getTreasuryTransfersPaginated } from './actions.server';
import { _TransfersDataTable } from './components/_TransfersDataTable';

const TABLE_ID = 'treasury-transfers';

export async function TransfersList({
  searchParams,
  canUpdate,
}: {
  searchParams: DataTableSearchParams;
  canUpdate: boolean;
}) {
  const tableParams = await getTableParams(searchParams, TABLE_ID);

  // Los facets se cargan lazy en el cliente (al abrir cada filtro), no en SSR.
  const [{ data, total }, preferences] = await Promise.all([
    getTreasuryTransfersPaginated(tableParams),
    getTablePreferences(TABLE_ID),
  ]);

  return (
    <Card>
      <CardContent>
        <_TransfersDataTable
          data={data}
          totalRows={total}
          searchParams={tableParams}
          tableId={TABLE_ID}
          canUpdate={canUpdate}
          initialColumnVisibility={preferences.columnVisibility ?? {}}
          initialFilterVisibility={preferences.filterVisibility ?? {}}
        />
      </CardContent>
    </Card>
  );
}
