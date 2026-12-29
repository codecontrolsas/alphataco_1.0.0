'use client';

import { getTablePreferences, saveTableViewPreferences } from '@/shared/actions/table-preferences';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { DEFAULT_PAGE_SIZE } from './helpers';

/**
 * Última elección de cada tabla en esta pestaña. Hace falta porque Next guarda un minuto las pantallas ya
 * visitadas: al volver por el menú se monta la tabla con los datos de antes del cambio.
 */
const chosenPageSizes = new Map<string, number>();

interface UseSavedPageSizeOptions {
  /** Clave de preferencias. Sin ella la elección vale solo mientras la tabla está montada. */
  tableId?: string;
  /** Valor que ya trajo quien monta la tabla (preferencia leída en el servidor o por un hook). */
  initialPageSize?: number;
  /** Pedir la preferencia al montar: para tablas de cliente a las que nadie se la pasa. */
  loadOnMount?: boolean;
}

/** Filas por página que eligió el usuario en una tabla, recordadas entre visitas. */
export function useSavedPageSize({ tableId, initialPageSize, loadOnMount = false }: UseSavedPageSizeOptions) {
  const [chosen, setChosen] = useState(() => (tableId ? chosenPageSizes.get(tableId) : undefined));

  const { data: preferences, isLoading } = useQuery({
    queryKey: ['table-page-size', tableId],
    queryFn: () => getTablePreferences(tableId!),
    enabled: loadOnMount && !!tableId && chosen === undefined,
    staleTime: 0,
    gcTime: 0,
  });

  const choosePageSize = useCallback(
    (pageSize: number) => {
      setChosen(pageSize);
      if (!tableId) return;
      chosenPageSizes.set(tableId, pageSize);
      void saveTableViewPreferences(tableId, { pageSize });
    },
    [tableId]
  );

  return {
    pageSize: chosen ?? initialPageSize ?? preferences?.pageSize ?? DEFAULT_PAGE_SIZE,
    isLoadingPageSize: isLoading,
    choosePageSize,
  };
}
