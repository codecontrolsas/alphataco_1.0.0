import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ChecklistAnswersList } from '@/features/Checklists/ChecklistAnswers/ChecklistAnswersList';
import {
  ChecklistAnswersSummary,
  ChecklistAnswersSummarySkeleton,
} from '@/features/Checklists/ChecklistAnswers/components/ChecklistAnswersSummary';
import { ChecklistAnswersTableSkeleton } from '@/features/Checklists/ChecklistAnswers/fallback/ChecklistAnswersTableSkeleton';
import { fetchChecklistTemplateById } from '@/features/Checklists/actions/checklist-queries';
import { ChecklistPDFButton } from '@/features/Checklists/components/ChecklistPDFButton';
import { fetchCustomFormById, fetchFormsAnswersByFormId } from '@/features/Formularios/actions/form-actions';
import { LegacyAnswersList } from '@/features/Formularios/components/forms/LegacyAnswersList';
import { PDFPreviewDialog } from '@/features/Formularios/components/pdf-preview-dialog';
import { TransporteSPANAYCHKHYS01 } from '@/features/Formularios/pdf/generators/TransporteSPANAYCHKHYS01';
import { TransporteSPANAYCHKHYS03 } from '@/features/Formularios/pdf/generators/TransporteSPANAYCHKHYS03';
import { TransporteSPANAYCHKHYS04 } from '@/features/Formularios/pdf/generators/TransporteSPANAYCHKHYS04';
import { toPdfSections } from '@/features/Formularios/utils/checklistView';
import { TONE_TO_BADGE, type StatusUi } from '@/features/Mantenimiento/lib/status-presentation';
import { isModuleEnabled } from '@/features/Modules/server/modules.server';
import { checkPermissionServer } from '@/features/Permissions/actions/permissions.server';
import { fetchCurrentCompany } from '@/shared/actions/company.actions';
import BackButton from '@/shared/components/common/BackButton';
import type { DataTableSearchParams } from '@/shared/components/common/DataTable/types';
import { RecordHeader } from '@/shared/components/common/RecordHeader';
import { StateBlock } from '@/shared/components/common/StateBlock';
import { CheckCircle2, ChevronLeft, CircleDashed, ClipboardCheck } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';

const ACTIVE_UI: Record<'active' | 'inactive', StatusUi> = {
  active: { label: 'Activo', tone: 'ok', icon: CheckCircle2 },
  inactive: { label: 'Inactivo', tone: 'neutral', icon: CircleDashed },
};

const renderForm = (activeFormType: string, companyLogo?: string) => {
  switch (activeFormType) {
    case 'Transporte SP-ANAY - CHK - HYS - 01':
      return (
        <TransporteSPANAYCHKHYS01
          title="CHECK LIST MANTENIMIENTO VEHICULAR"
          description="Pdf vacio"
          companyLogo={companyLogo}
          preview
        />
      );
    case 'Transporte SP-ANAY - CHK - HYS - 03':
      return (
        <TransporteSPANAYCHKHYS03
          title="CHECK LIST INSPECCION VEHICULAR"
          description="Pdf vacio"
          companyLogo={companyLogo}
          preview
        />
      );
    case 'Transporte SP-ANAY - CHK - HYS - 04':
      return (
        <TransporteSPANAYCHKHYS04
          title="INSPERCION DIARIA DE VEHICULO"
          description="Pdf vacio"
          companyLogo={companyLogo}
          preview
        />
      );
    default:
      return <StateBlock variant="empty" title="No hay formulario seleccionado" />;
  }
};

export default async function FormDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, resolvedSearchParams, canView, canCreate, canUpdate, checklistsOn] = await Promise.all([
    params,
    searchParams,
    checkPermissionServer('formularios', 'formularios', 'view'),
    checkPermissionServer('formularios', 'formularios', 'create'),
    checkPermissionServer('formularios', 'formularios', 'update'),
    isModuleEnabled('checklists'),
  ]);
  const canConfigure = canUpdate && checklistsOn;

  if (!canView) {
    return (
      <div className="space-y-6 px-4 py-4 sm:px-7">
        <BackButton />
        <StateBlock variant="noperm" title="No tenés permiso para ver formularios" />
      </div>
    );
  }

  // Intentar obtener el checklist desde la nueva estructura normalizada
  const checklistTemplate = await fetchChecklistTemplateById(id);

  // Si es un checklist normalizado → usar el nuevo DataTable
  if (checklistTemplate) {
    const status = ACTIVE_UI[checklistTemplate.is_active ? 'active' : 'inactive'];
    const StatusIcon = status.icon;

    return (
      <div className="space-y-4 px-4 py-4 sm:px-7">
        <section className="bg-card overflow-hidden rounded-xl border">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span className="bg-brand-subtle text-brand-subtle-foreground flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-1">
                <Link
                  href="/dashboard/forms"
                  className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs font-medium"
                >
                  <ChevronLeft className="size-3.5" aria-hidden="true" />
                  Formularios
                </Link>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-semibold text-balance sm:text-2xl">{checklistTemplate.name}</h1>
                  <Badge variant={TONE_TO_BADGE[status.tone]}>
                    <StatusIcon className="size-3" aria-hidden="true" />
                    {status.label}
                  </Badge>
                </div>
                <p className="text-muted-foreground text-sm text-pretty">
                  <span className="font-mono text-xs">{checklistTemplate.code}</span>
                  {checklistTemplate.description ? ` · ${checklistTemplate.description}` : ''}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <ChecklistPDFButton
                templateName={checklistTemplate.name}
                templateCode={checklistTemplate.code}
                sections={toPdfSections(checklistTemplate)}
              />
              {canConfigure && (
                <Link className={buttonVariants({ variant: 'outline' })} href={`/dashboard/forms/${id}/edit`}>
                  Editar plantilla
                </Link>
              )}
              {canCreate && checklistTemplate.is_active && (
                <Link className={buttonVariants({ variant: 'default' })} href={`/dashboard/forms/${id}/new`}>
                  Nueva respuesta
                </Link>
              )}
            </div>
          </div>
          <Suspense fallback={<ChecklistAnswersSummarySkeleton />}>
            <ChecklistAnswersSummary templateId={id} />
          </Suspense>
        </section>

        <Suspense fallback={<ChecklistAnswersTableSkeleton />}>
          <Card className="py-5">
            <CardContent className="px-4 sm:px-5">
              <ChecklistAnswersList searchParams={resolvedSearchParams as DataTableSearchParams} templateId={id} />
            </CardContent>
          </Card>
        </Suspense>
      </div>
    );
  }

  // Si es un formulario de la estructura antigua
  const formInfo = await fetchCustomFormById(id);

  if (formInfo.length === 0) {
    return (
      <div className="space-y-6 px-4 py-4 sm:px-7">
        <BackButton />
        <StateBlock variant="error" title="No se encontró el formulario" description={`ID: ${id}`} />
      </div>
    );
  }

  const [answers, company] = await Promise.all([fetchFormsAnswersByFormId(id), fetchCurrentCompany()]);
  const companyLogo = company?.[0]?.company_logo ?? undefined;
  const formName = formInfo[0].name;
  const formDescription = (answers[0]?.form_id?.form as { description?: string } | undefined)?.description ?? '';

  // Los formularios legacy todavía no admiten cargar respuestas nuevas: sin botón «Nueva respuesta».
  return (
    <div className="space-y-6 px-4 py-4 sm:px-7">
      <BackButton />

      <RecordHeader
        identity={
          <div className="min-w-0 space-y-1">
            <h1 className="text-2xl font-bold">{formName}</h1>
            {formDescription && <p className="text-muted-foreground text-sm">{formDescription}</p>}
          </div>
        }
        actions={
          <PDFPreviewDialog buttonText="Imprimir vacío">
            <div className="h-full w-full bg-white">{renderForm(formName, companyLogo)}</div>
          </PDFPreviewDialog>
        }
      />

      <LegacyAnswersList answers={answers} />
    </div>
  );
}
