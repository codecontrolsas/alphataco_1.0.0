import { Card, CardContent } from '@/components/ui/card';
import { getTablePreferences } from '@/shared/actions/table-preferences';
import type { DataTableSearchParams } from '@/shared/components/common/DataTable/types';
import { getTableParams } from '@/shared/lib/table-preferences.server';
import { getHseTrainingCompliancePaginated } from './actions.server';
import { _TrainingComplianceDataTable } from './components/_TrainingComplianceDataTable';

const TABLE_ID = 'hse-training-compliance';

/** Cumplimiento de una capacitación: quién aprobó, intentos, pendientes y vencidas. */
export async function TrainingComplianceList({
  searchParams,
  trainingId,
}: {
  searchParams: DataTableSearchParams;
  trainingId: string;
}) {
  const tableParams = await getTableParams(searchParams, TABLE_ID);
  const [{ data, total }, preferences] = await Promise.all([
    getHseTrainingCompliancePaginated(tableParams, trainingId),
    getTablePreferences(TABLE_ID),
  ]);
  return (
    <Card>
      <CardContent>
        <_TrainingComplianceDataTable
          data={data}
          totalRows={total}
          searchParams={tableParams}
          tableId={TABLE_ID}
          trainingId={trainingId}
          initialColumnVisibility={preferences.columnVisibility ?? {}}
          initialFilterVisibility={preferences.filterVisibility ?? {}}
        />
      </CardContent>
    </Card>
  );
}
