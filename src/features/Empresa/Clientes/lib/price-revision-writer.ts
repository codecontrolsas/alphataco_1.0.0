import { Prisma } from '@/generated/prisma/client';
import { argentinaDate } from '@/shared/lib/argentina-time';
import { currentRevision } from './price-at';

/**
 * Único escritor de `service_items.item_price`.
 *
 * El precio vigente vive en dos lugares por diseño: `service_items.item_price` (lo que consulta
 * el resto del sistema) y la revisión marcada `is_current` (de dónde salió). Que no divergan no
 * puede depender de que cada camino se acuerde de escribir los dos: los caminos que cambian un
 * precio — alta del ítem, edición a mano, corrida de una regla y el job que activa los precios
 * con vigencia futura — pasan por `syncCurrentPrice`.
 *
 * La vigencia manda: una revisión con `valid_from` futura se guarda pero no toca `item_price`
 * hasta ese día (lo activa el job `price-revisions-due`). Una con fecha pasada queda vigente
 * sólo si no hay otra posterior que ya rija.
 */
export interface PriceRevisionWrite {
  serviceItemId: string;
  /** Precio nuevo. Ya validado por quien llama. */
  price: Prisma.Decimal;
  /** Precio que regía en `validFrom`. `null` en el alta del ítem: no había anterior. */
  previousPrice: Prisma.Decimal | null;
  validFrom: Date;
  source: 'manual' | 'index' | 'polynomial';
  reason?: string | null;
  createdBy?: string | null;
  /** Corrida a la que pertenece, cuando viene de una regla. */
  runId?: string | null;
}

/**
 * Escribe la revisión y deja el ítem con el precio que rige hoy, dentro de la transacción de
 * quien llama. Devuelve si la revisión nueva ya quedó vigente o espera su fecha.
 *
 * Recibe el `tx` en vez de abrir su propia transacción: el alta de un ítem y la corrida de una
 * regla ya vienen dentro de una, y anidarlas dejaría el ítem escrito sin su revisión si la de
 * afuera falla después.
 */
export async function writePriceRevision(
  tx: Prisma.TransactionClient,
  write: PriceRevisionWrite,
  today: string = argentinaDate()
): Promise<{ id: string; applied: boolean }> {
  const created = await tx.service_item_price_revisions.create({
    data: {
      service_item_id: write.serviceItemId,
      price: write.price,
      previous_price: write.previousPrice,
      is_current: false,
      valid_from: write.validFrom,
      source: write.source,
      change_reason: write.reason?.trim() || null,
      created_by: write.createdBy ?? null,
      run_id: write.runId ?? null,
    },
    select: { id: true },
  });

  const currentId = await syncCurrentPrice(tx, write.serviceItemId, today);
  return { id: created.id, applied: currentId === created.id };
}

/**
 * Deja vigente (`is_current` + `item_price`) la revisión que rige `today`. Si ya lo estaba, no
 * escribe nada. Devuelve el id de la vigente.
 *
 * El orden de las escrituras no es negociable: bajar la vigente ANTES de subir la nueva, porque
 * `uq_price_revisions_one_current_per_item` es un índice único parcial que no admite dos
 * vigentes por ítem.
 */
export async function syncCurrentPrice(
  tx: Prisma.TransactionClient,
  serviceItemId: string,
  today: string = argentinaDate()
): Promise<string | null> {
  const revisions = await tx.service_item_price_revisions.findMany({
    where: { service_item_id: serviceItemId },
    select: { id: true, price: true, valid_from: true, created_at: true, is_current: true },
  });
  const target = currentRevision(revisions, today);
  if (!target) return null;
  if (target.is_current) return target.id;

  await tx.service_item_price_revisions.updateMany({
    where: { service_item_id: serviceItemId, is_current: true },
    data: { is_current: false },
  });
  await tx.service_item_price_revisions.update({ where: { id: target.id }, data: { is_current: true } });
  await tx.service_items.update({ where: { id: serviceItemId }, data: { item_price: target.price } });
  return target.id;
}

/**
 * ¿Cambió el precio? Compara por VALOR, no por identidad ni por texto.
 *
 * `Decimal` es un objeto: `!==` siempre da true. Y comparar `toString()` haría que `10` y
 * `10.0000` parezcan distintos y generen una revisión fantasma cada vez que se guarda el ítem
 * sin tocar el precio.
 */
export function priceChanged(before: Prisma.Decimal, after: Prisma.Decimal): boolean {
  return !before.equals(after);
}
