import 'server-only';

import type { Prisma } from '@/generated/prisma/client';
import { groupByItem, priceAt } from './price-at';

/**
 * Carga el historial de precios de varios ítems en una consulta y devuelve con qué precio se
 * cobra cada uno en un día dado.
 *
 * Lo usan las certificaciones: cada parte se cobra al precio que regía en su fecha. Tomar el
 * precio de hoy haría que un aumento de diciembre se cuele en un borrador de noviembre que se
 * emite tarde.
 *
 * Se tipa con lo que usa (`Pick`) para aceptar tanto el cliente como una transacción.
 */
export async function loadItemPriceHistory(
  db: Pick<Prisma.TransactionClient, 'service_item_price_revisions'>,
  serviceItemIds: string[]
): Promise<(serviceItemId: string, day: string, fallback: Prisma.Decimal) => Prisma.Decimal> {
  const ids = [...new Set(serviceItemIds)];
  const rows =
    ids.length === 0
      ? []
      : await db.service_item_price_revisions.findMany({
          where: { service_item_id: { in: ids } },
          select: { id: true, service_item_id: true, price: true, valid_from: true, created_at: true },
        });
  const byItem = groupByItem(rows);
  return (serviceItemId, day, fallback) => priceAt(byItem.get(serviceItemId) ?? [], day, fallback);
}
