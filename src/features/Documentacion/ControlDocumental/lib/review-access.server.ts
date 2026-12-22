import 'server-only';

import { getVisibleFitKinds } from '@/features/Documentacion/CumplimientoClientes/lib/customer-compliance.server';
import { checkPermissionServer } from '@/features/Permissions/actions/permissions.server';
import type { ComplianceApplies } from '../../shared/compliance/types';

const MODULE = 'documentacion';
const TAB = 'revision-por-cliente';

/**
 * Permisos de la revisión por cliente. Con el módulo `control_documental` apagado la pestaña no existe para nadie, así que
 * los dos dan `false`. Además hay que poder ver los documentos de ese tipo de recurso.
 */
export async function getReviewAccess(kind: ComplianceApplies): Promise<{ canView: boolean; canReview: boolean }> {
  const [kinds, view, approve] = await Promise.all([
    getVisibleFitKinds(),
    checkPermissionServer(MODULE, TAB, 'view'),
    checkPermissionServer(MODULE, TAB, 'approve'),
  ]);
  const seesKind = kinds.includes(kind);
  return { canView: seesKind && (view || approve), canReview: seesKind && approve };
}
