import { Card, CardContent } from '@/components/ui/card';
import { RECORD_TABLE_IDS } from '@/features/Documentacion/lists-shared/record-documents';
import { DocumentStateMetricsSection } from '@/features/Documentacion/shared/components/DocumentStateMetricsSection';
import { getTablePreferences } from '@/shared/actions/table-preferences';
import { stripPrefixFromSearchParams } from '@/shared/components/common/DataTable/helpers';
import type { DataTableSearchParams } from '@/shared/components/common/DataTable/types';
import { _EquipmentPermanentDocumentsDataTable } from './components/_EquipmentPermanentDocumentsDataTable';
import { getEquipmentPermanentDocumentStateCounts } from './metrics.server';
import { getEquipmentPermanentDocumentsPaginated } from './queries.server';

// ============================================================================
// CONSTANTS
// ============================================================================

export const TABLE_ID = 'equipment-permanent-docs';

// ============================================================================
// TYPES
// ============================================================================

interface EquipmentPermanentDocumentsListProps {
  searchParams: Record<string, string | string[] | undefined>;
  equipmentId?: string;
}

// ============================================================================
// SERVER COMPONENT
// ============================================================================

export async function EquipmentPermanentDocumentsList({
  searchParams,
  equipmentId,
}: EquipmentPermanentDocumentsListProps) {
  // La ficha tiene su propio id (preferencias y params de URL separados del listado general).
  const tableId = equipmentId ? RECORD_TABLE_IDS.equipmentPermanent : TABLE_ID;
  // Extraer solo los params de esta tabla (quitar prefijo)
  const tableParams = stripPrefixFromSearchParams(searchParams as DataTableSearchParams, tableId);

  // Las tarjetas arrancan YA, en paralelo con la tabla (si no, su consulta esperaría a que la tabla resuelva).
  const counts = equipmentId ? undefined : getEquipmentPermanentDocumentStateCounts();
  // Si la tabla falla antes de que se lean las tarjetas, el rechazo no queda sin manejar (la sección ya lo atrapa al leerlo).
  void counts?.catch(() => undefined);
  const [{ data, total }, preferences] = await Promise.all([
    getEquipmentPermanentDocumentsPaginated(tableParams, equipmentId),
    getTablePreferences(tableId),
  ]);

  return (
    <div className="space-y-6">
      {/* Embebida en la ficha de un equipo (equipmentId) no se muestran las tarjetas. */}
      {counts && <DocumentStateMetricsSection tableId={TABLE_ID} counts={counts} />}

      <Card>
        <CardContent>
          <_EquipmentPermanentDocumentsDataTable
            data={data}
            totalRows={total}
            searchParams={tableParams}
            tableId={tableId}
            initialColumnVisibility={preferences.columnVisibility ?? {}}
            initialFilterVisibility={preferences.filterVisibility ?? {}}
            equipmentId={equipmentId}
          />
        </CardContent>
      </Card>
    </div>
  );
}
