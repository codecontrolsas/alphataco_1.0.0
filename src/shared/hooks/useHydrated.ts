'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * `false` en el servidor y durante la hidratación; `true` después. Para lo que depende de datos que solo tiene
 * el navegador (ej. los permisos en caché de React Query) y que el HTML del servidor no puede incluir.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
