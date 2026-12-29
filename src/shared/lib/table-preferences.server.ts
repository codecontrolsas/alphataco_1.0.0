import 'server-only';

import { logger } from '@/lib/logger';
import {
  applyTablePreferences,
  stripPrefixFromSearchParams,
  type TablePreferences,
} from '@/shared/components/common/DataTable/helpers';
import type { DataTableSearchParams } from '@/shared/components/common/DataTable/types';
import { prisma } from '@/shared/lib/prisma';
import { getSessionUserId } from '@/shared/lib/session';
import { cache } from 'react';

/**
 * Preferencias de una tabla para el usuario en sesión. Memorizada por request: el listado las pide una vez
 * para armar los params y otra para las columnas y filtros visibles, y es una sola consulta.
 */
export const readTablePreferences = cache(async (tableId: string): Promise<TablePreferences> => {
  try {
    const userId = await getSessionUserId();
    if (!userId) return {};

    const pref = await prisma.user_table_preferences.findUnique({
      where: { user_id: tableId ? `${userId}:${tableId}` : userId },
      select: { preferences: true },
    });

    return (pref?.preferences as TablePreferences | null | undefined) ?? {};
  } catch (error) {
    logger.error('Error getting table preferences', { data: { error, tableId } });
    return {};
  }
});

/**
 * Params de una tabla para el render del servidor: los de la URL sin el prefijo y, donde la URL no dice nada,
 * lo que el usuario dejó guardado (filas por página). Así la primera carga ya trae la cantidad elegida.
 *
 * @param tableId Clave de preferencias, si es distinta del namespace de la URL.
 */
export async function getTableParams(
  searchParams: DataTableSearchParams,
  paramNamespace: string,
  tableId: string = paramNamespace
): Promise<DataTableSearchParams> {
  const preferences = await readTablePreferences(tableId);
  return applyTablePreferences(stripPrefixFromSearchParams(searchParams, paramNamespace), preferences);
}
