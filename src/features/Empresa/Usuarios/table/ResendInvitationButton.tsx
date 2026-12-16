'use client';

import { Button } from '@/components/ui/button';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Send } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { resendCompanyUserInvitation } from '../invitations.server';
import { COMPANY_USERS_QUERY_KEY } from './UserStatusCell';

/** Reenvía el enlace para definir la contraseña a un usuario que todavía no entró. */
export function ResendInvitationButton({ shareCompanyUserId }: { shareCompanyUserId: string }) {
  const queryClient = useQueryClient();
  const [isPending, setIsPending] = useState(false);

  const handleClick = async () => {
    setIsPending(true);
    try {
      const result = await resendCompanyUserInvitation(shareCompanyUserId);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message, { description: 'El enlace anterior dejó de servir. El nuevo vence en 24 horas.' });
      await queryClient.invalidateQueries({ queryKey: [...COMPANY_USERS_QUERY_KEY] });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Button type="button" variant="ghost" size="sm" className="h-7 gap-1.5" onClick={handleClick} disabled={isPending}>
      {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
      <span className="text-xs">{isPending ? 'Enviando…' : 'Reenviar invitación'}</span>
    </Button>
  );
}
