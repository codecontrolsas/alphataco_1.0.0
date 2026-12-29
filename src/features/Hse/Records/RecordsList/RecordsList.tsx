import { Card, CardContent } from '@/components/ui/card';
import { getTablePreferences } from '@/shared/actions/table-preferences';
import type { DataTableSearchParams } from '@/shared/components/common/DataTable/types';
import { getTableParams } from '@/shared/lib/table-preferences.server';
import { getHseRecordsPaginated } from './actions.server';
import { _RecordsDataTable } from './components/_RecordsDataTable';

const TABLE_ID = 'hse-records';

export async function RecordsList({ searchParams }: { searchParams: DataTableSearchParams }) {
  const tableParams = await getTableParams(searchParams, TABLE_ID);
  // Los facets se cargan lazy en el cliente (al abrir cada filtro), no en SSR.
  const [{ data, total }, preferences] = await Promise.all([
    getHseRecordsPaginated(tableParams),
    getTablePreferences(TABLE_ID),
  ]);
  return (
    <Card>
      <CardContent>
        <_RecordsDataTable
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
