import { SectionCard } from '@/shared/components/common/SectionCard';
import { StateBlock } from '@/shared/components/common/StateBlock';
import { getActiveCompanyId } from '@/shared/lib/tenant';
import type { ComplianceApplies } from '../../shared/compliance/types';
import { getReviewAccess } from '../lib/review-access.server';
import { loadDocumentCustomerStates } from '../lib/review-items.server';
import { ReviewBoard } from './_ReviewBoard';

interface DocumentCustomersSectionProps {
  kind: ComplianceApplies;
  resourceId: string;
  documentId: string;
  /** El documento está vencido: hay que renovarlo antes de aprobarlo. */
  expired: boolean;
}

/** Sección «Clientes» de la ficha de un documento: en qué estado está para cada cliente, y la decisión al lado. */
export async function DocumentCustomersSection({
  kind,
  resourceId,
  documentId,
  expired,
}: DocumentCustomersSectionProps) {
  const [access, data] = await Promise.all([
    getReviewAccess(kind),
    getActiveCompanyId().then((companyId) => loadDocumentCustomerStates(companyId, kind, resourceId, documentId)),
  ]);

  return (
    <SectionCard
      title="Estado por cliente"
      description={
        expired
          ? 'El documento está vencido: renovalo para poder presentarlo o aprobarlo.'
          : 'El mismo documento puede estar aprobado para un cliente y rechazado para otro.'
      }
    >
      {!access.canView ? (
        <StateBlock variant="noperm" title="No tenés permiso para ver la revisión por cliente" />
      ) : !data || data.customers.length === 0 ? (
        <StateBlock
          variant="empty"
          title="Ningún cliente pide este documento"
          description={`Afectá ${kind === 'Persona' ? 'a la persona' : 'el equipo'} a un cliente desde Comercial para presentarlo.`}
        />
      ) : (
        <ReviewBoard
          kind={kind}
          canReview={access.canReview}
          noun={{ one: 'cliente', many: 'clientes' }}
          rows={data.customers.map((customer) => ({
            key: customer.customerId,
            documentId,
            uploadedAt: data.uploadedAt,
            customerId: customer.customerId,
            name: customer.customerName,
            title: customer.customerName,
            state: expired && customer.state !== 'rechazado' ? 'vencido' : customer.state,
            review: customer.review,
          }))}
        />
      )}
    </SectionCard>
  );
}
