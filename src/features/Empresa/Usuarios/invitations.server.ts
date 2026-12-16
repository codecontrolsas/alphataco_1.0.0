'use server';

import { checkPermissionServer } from '@/features/Permissions/actions/permissions.server';
import { Logger } from '@/lib/logger';
import { COMPANY_USERS_INVALIDATION } from '@/shared/constants/cache-invalidation-map';
import { createPasswordSetupLink, withCredentialTransaction } from '@/shared/lib/auth-credentials';
import { sendInvitationEmail } from '@/shared/lib/mail/templates/auth';
import { prisma } from '@/shared/lib/prisma';
import { prismaSystem } from '@/shared/lib/prisma-system';
import { getSessionUserId } from '@/shared/lib/session';
import { getActiveCompanyId } from '@/shared/lib/tenant';
import { invalidateCacheTags } from '@/shared/utils/cache-invalidation';

/**
 * Reenvío de la invitación de un usuario que todavía no definió su contraseña (tab Empresa → Usuarios).
 *
 * Emite un enlace nuevo de 24 h y borra los anteriores de ese usuario: el que quedó en un correo viejo deja de servir,
 * así nunca hay dos enlaces vivos para la misma cuenta. Exige el mismo permiso que el alta (`create`), porque reenviar
 * equivale a volver a invitar.
 *
 * Perímetro: la fila se busca por `{ id, company_id: activa }` con el cliente de la app; las tablas `auth_*` van por el
 * de sistema DESPUÉS de validar sesión, permiso y empresa (igual que el alta en `register-user.ts`).
 */
const logger = new Logger('Empresa/Usuarios/invitations');

/** Evita que dos clics seguidos manden dos correos (y que el segundo invalide el enlace del primero). */
const RESEND_COOLDOWN_MS = 60 * 1000;

export type ResendInvitationResult =
  | { success: true; message: string; expiresAt: string }
  | { success: false; error: string };

export async function resendCompanyUserInvitation(shareCompanyUserId: string): Promise<ResendInvitationResult> {
  try {
    const [companyId, actor] = await Promise.all([getActiveCompanyId(), getSessionUserId()]);
    if (!actor) return { success: false, error: 'Sesión requerida' };

    if (!(await checkPermissionServer('configuracion', 'usuarios-empleados', 'create'))) {
      return { success: false, error: 'No tenés permiso para invitar usuarios en esta empresa' };
    }

    const shareUser = await prisma.share_company_users.findFirst({
      where: { id: shareCompanyUserId, company_id: companyId },
      select: { is_active: true, profile: { select: { email: true, fullname: true, credential_id: true } } },
    });
    const credentialId = shareUser?.profile?.credential_id;
    const email = shareUser?.profile?.email;
    if (!shareUser || !credentialId || !email) {
      return { success: false, error: 'Usuario no encontrado en la empresa activa' };
    }
    if (!shareUser.is_active) {
      return { success: false, error: 'El usuario está dado de baja. Reactivalo antes de reenviarle la invitación.' };
    }

    const [account, lastLink] = await Promise.all([
      prismaSystem.account.findFirst({ where: { userId: credentialId }, select: { id: true } }),
      prismaSystem.verification.findFirst({
        where: { value: credentialId, identifier: { startsWith: 'reset-password:' } },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      }),
    ]);
    if (account) {
      return { success: false, error: 'El usuario ya definió su contraseña: puede entrar con su correo.' };
    }
    if (lastLink && Date.now() - lastLink.createdAt.getTime() < RESEND_COOLDOWN_MS) {
      return { success: false, error: 'La invitación se envió hace menos de un minuto. Esperá un momento.' };
    }

    const url = await withCredentialTransaction(companyId, actor, async (tx) => {
      await tx.verification.deleteMany({
        where: { value: credentialId, identifier: { startsWith: 'reset-password:' } },
      });
      return createPasswordSetupLink(tx, credentialId);
    });

    await invalidateCacheTags(COMPANY_USERS_INVALIDATION);

    const company = await prisma.company.findUnique({ where: { id: companyId }, select: { company_name: true } });
    const sent = await sendInvitationEmail({
      to: email,
      name: shareUser.profile?.fullname,
      companyName: company?.company_name ?? 'tu empresa',
      url,
    });
    if (!sent) {
      logger.warn('Invitación regenerada pero el correo no salió', { data: { shareCompanyUserId } });
      return { success: false, error: 'No se pudo enviar el correo. Probá de nuevo en unos minutos.' };
    }

    logger.info('Invitación reenviada', { data: { shareCompanyUserId, companyId } });
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    return { success: true, message: `Invitación reenviada a ${email}`, expiresAt };
  } catch (error) {
    logger.error('Error reenviando la invitación', { data: { error, shareCompanyUserId } });
    return { success: false, error: 'No se pudo reenviar la invitación' };
  }
}
