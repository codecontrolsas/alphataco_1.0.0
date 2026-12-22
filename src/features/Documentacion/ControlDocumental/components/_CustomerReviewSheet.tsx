'use client';

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { StateBlock } from '@/shared/components/common/StateBlock';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import type { ComplianceApplies } from '../../shared/compliance/types';
import { formatDocumentPeriod } from '../../shared/components/DocumentCells';
import { getCustomerReviewDetail } from '../actions/review';
import { ReviewBoard } from './_ReviewBoard';

export interface ReviewTarget {
  kind: ComplianceApplies;
  resourceId: string;
  customerId: string;
}

interface CustomerReviewSheetProps extends ReviewTarget {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "Pérez Ana · Cliente". */
  label: string;
  /** Aviso que no es de documentos (equipo no operativo). */
  notice?: string;
}

const formatDay = (day: string) => day.split('-').reverse().join('/');

/** Panel con todos los documentos de una persona o un equipo para un cliente: su estado y la decisión al lado. */
export function CustomerReviewSheet({
  kind,
  resourceId,
  customerId,
  open,
  onOpenChange,
  label,
  notice,
}: CustomerReviewSheetProps) {
  const { data, isPending, isError } = useQuery({
    queryKey: ['customer-review', kind, resourceId, customerId],
    queryFn: () => getCustomerReviewDetail({ kind, resourceId, customerId }),
    enabled: open,
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto pb-0 sm:max-w-xl">
        <SheetHeader className="p-0">
          <SheetTitle className="pr-8">{label}</SheetTitle>
          <SheetDescription>
            Documentos que pide este cliente. Aprobar o rechazar acá vale solo para él.
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-3 pt-4">
          {notice && <p className="text-danger-subtle-foreground text-sm">{notice}</p>}
          {isPending ? (
            <div className="space-y-2" aria-hidden="true">
              {['a', 'b', 'c', 'd'].map((key) => (
                <Skeleton key={key} className="h-16 w-full" />
              ))}
            </div>
          ) : isError ? (
            <StateBlock
              variant="error"
              title="No se pudieron cargar los documentos"
              description="Cerrá el panel y probá de nuevo."
            />
          ) : !data.items || data.items.length === 0 ? (
            <StateBlock
              variant="empty"
              title="Este cliente no pide documentos"
              description="Ningún tipo de documento le aplica, o ya no está afectado."
            />
          ) : (
            <ReviewBoard
              kind={kind}
              canReview={data.canReview}
              stickyActions
              noun={{ one: 'documento', many: 'documentos' }}
              rows={data.items.map((item) => ({
                key: item.documentId ?? item.typeId,
                documentId: item.documentId,
                uploadedAt: item.uploadedAt,
                customerId,
                name: item.typeName,
                title: item.documentId ? (
                  <Link
                    href={`/dashboard/document/${item.documentId}?resource=${kind === 'Persona' ? 'Persona' : 'Equipos'}`}
                    target="_blank"
                    className="hover:text-brand-ink focus-visible:ring-ring rounded outline-none hover:underline focus-visible:ring-2"
                  >
                    {item.typeName}
                  </Link>
                ) : (
                  item.typeName
                ),
                detail: [
                  item.required ? 'Obligatorio' : 'Opcional',
                  item.period && `Período ${formatDocumentPeriod(item.period)}`,
                  item.validityDay && `Vence el ${formatDay(item.validityDay)}`,
                ]
                  .filter(Boolean)
                  .join(' · '),
                state: item.state,
                review: item.review,
              }))}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
