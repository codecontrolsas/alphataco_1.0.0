import 'server-only';

import { prismaSystem } from '@/shared/lib/prisma-system';

/**
 * Estado de la invitación de cada usuario: si todavía no definió su contraseña y hasta cuándo vale el último enlace.
 *
 * Un usuario invitado sin contraseña no tiene ninguna fila en `auth_account` (ni de contraseña ni de Google): esa es la
 * señal de "invitación pendiente". El enlace es una fila de `auth_verification` (`reset-password:<token>` con el id del
 * usuario como valor); se toma el que vence más tarde. Si no queda ninguno, la invitación no tiene enlace válido.
 *
 * Va por el cliente de sistema: `auth_*` está cerrada al rol de la app. Lee solo las credenciales que le pasan, que
 * salen de la lista de usuarios de la empresa activa (ya acotada por permiso y empresa).
 *
 * Se devuelve la fecha y no "vencida sí/no": la lista se cachea y el vencimiento se evalúa al mostrarla.
 */
export type InvitationState = { expiresAt: Date | null };

export async function loadInvitationStates(credentialIds: string[]): Promise<Map<string, InvitationState>> {
  const ids = [...new Set(credentialIds)];
  if (ids.length === 0) return new Map();

  const withAccount = await prismaSystem.account.findMany({
    where: { userId: { in: ids } },
    select: { userId: true },
    distinct: ['userId'],
  });
  const activated = new Set(withAccount.map((row) => row.userId));
  const pending = ids.filter((id) => !activated.has(id));
  if (pending.length === 0) return new Map();

  const links = await prismaSystem.verification.findMany({
    where: { value: { in: pending }, identifier: { startsWith: 'reset-password:' } },
    select: { value: true, expiresAt: true },
  });

  const states = new Map<string, InvitationState>(pending.map((id) => [id, { expiresAt: null }]));
  for (const link of links) {
    const current = states.get(link.value);
    if (current && (!current.expiresAt || link.expiresAt > current.expiresAt)) {
      states.set(link.value, { expiresAt: link.expiresAt });
    }
  }
  return states;
}
