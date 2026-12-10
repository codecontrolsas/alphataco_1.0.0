'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import type { fetchAllEquipmentBasicData } from '@/features/Mantenimiento/actions/equipment-basic';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo } from 'react';
import { useNewRequestData } from '../hooks/useNewRequestData';
import { useNewRequestHandlers } from '../hooks/useNewRequestHandlers';
import { useNewRequestState } from '../hooks/useNewRequestState';
import { useSubmitNewRequest } from '../hooks/useSubmitNewRequest';
import { canAdvanceStep } from '../lib/can-advance-step';
import { NewRequestCompletion } from './nuevo-pedido/NewRequestCompletion';
import { RequestSummaryPanel, type SummaryRow } from './nuevo-pedido/RequestSummaryPanel';
import { StepChecklistItems } from './nuevo-pedido/StepChecklistItems';
import { StepConfirm } from './nuevo-pedido/StepConfirm';
import { StepEquipmentSelector } from './nuevo-pedido/StepEquipmentSelector';
import { StepManualRepairs } from './nuevo-pedido/StepManualRepairs';
import { StepRequestType } from './nuevo-pedido/StepRequestType';
import { StepResource } from './nuevo-pedido/StepResource';
import { StepSupervisor } from './nuevo-pedido/StepSupervisor';
import { WizardHeader } from './nuevo-pedido/WizardHeader';
import { WizardNavigation } from './nuevo-pedido/WizardNavigation';

interface NuevoPedidoChecklistFormProps {
  equipment: Awaited<ReturnType<typeof fetchAllEquipmentBasicData>>;
  default_equipment_id?: string;
  onSuccess?: () => void;
  driverEmployeeId?: string;
  driverName?: string;
  driverFileNumber?: string;
  skipSupervisorQuestion?: boolean;
  successRedirectUrl?: string;
}

export function NuevoPedidoChecklistForm({
  equipment,
  default_equipment_id,
  onSuccess,
  driverEmployeeId,
  driverName,
  driverFileNumber,
  skipSupervisorQuestion = false,
  successRedirectUrl,
}: NuevoPedidoChecklistFormProps) {
  const router = useRouter();

  // Km/horas del equipo por defecto (flujo QR), para precargar la medición
  const defaultEquip = default_equipment_id ? equipment?.find((e) => e.id === default_equipment_id) : null;

  const state = useNewRequestState({
    defaultEquipmentId: default_equipment_id,
    defaultKilometer: defaultEquip?.kilometer,
    defaultEngineHours: defaultEquip?.engine_hours,
    skipSupervisorQuestion,
  });
  const data = useNewRequestData({ state, equipment, defaultEquipmentId: default_equipment_id });
  const handlers = useNewRequestHandlers(state, data);
  const { handleSubmit } = useSubmitNewRequest({
    state,
    data,
    defaultEquipmentId: default_equipment_id,
    driverEmployeeId,
    skipSupervisorQuestion,
    onSuccess,
  });

  const { steps, currentStepKey } = data;
  const { currentStep, requestType, isSubmitting, isCurrentUserSupervisor } = state;

  const canAdvance = canAdvanceStep({
    stepKey: currentStepKey,
    requestType,
    hasPendingManualDraft: state.hasPendingManualDraft,
    hasOrphanManualDraft: state.hasOrphanManualDraft,
    selectedEquipmentId: state.selectedEquipmentId,
    selectedTemplateId: state.selectedTemplateId,
    selectedPreventiveProgramId: state.selectedPreventiveProgramId,
    selectedDeviationCount: state.selectedDeviations.length,
    manualItemCount: state.manualItems.length,
    manualRepairCount: state.manualRepairs.length,
    selectedSupervisorId: state.selectedSupervisorId,
    isCurrentUserSupervisor,
  });

  const { setCurrentStep } = state;
  // Solo se vuelve a pasos ya hechos: adelantar saltearía las validaciones de cada paso
  const handleGoToStep = useCallback(
    (index: number) => {
      if (index < currentStep) setCurrentStep(index);
    },
    [currentStep, setCurrentStep]
  );

  const resourceNoun = data.isOtherEquipment ? 'Equipamiento' : 'Equipo';
  // El paso del recurso se nombra con lo que se eligió en "Para quién"
  const headerSteps = useMemo(
    () => steps.map((step) => (step.key === 'equipment' ? { ...step, title: resourceNoun } : step)),
    [steps, resourceNoun]
  );
  const itemCount = requestType === 'manual' ? state.manualRepairs.length : state.selectedDeviations.length;
  const summaryRows: SummaryRow[] = [
    { step: 'resource', label: 'Para', value: resourceNoun },
    {
      step: 'equipment',
      label: resourceNoun,
      value: data.selectedEquipment?.label ?? null,
      detail: [data.selectedEquipment?.typeName, data.selectedEquipment?.subTypeName].filter(Boolean).join(' · '),
    },
    {
      step: 'type',
      label: 'Tipo de pedido',
      value:
        requestType === 'preventive'
          ? 'Preventivo'
          : requestType === 'manual'
            ? 'Correctivo manual'
            : 'Desde checklist',
      detail:
        requestType === 'preventive'
          ? data.selectedPreventiveProgram?.name ?? null
          : requestType === 'checklist'
            ? data.selectedTemplate?.name ?? null
            : null,
    },
    {
      step: 'items',
      label: requestType === 'manual' ? 'Reparaciones' : 'Desvíos',
      value:
        itemCount > 0
          ? `${itemCount} ${requestType === 'manual' ? (itemCount === 1 ? 'reparación' : 'reparaciones') : itemCount === 1 ? 'desvío' : 'desvíos'}`
          : null,
    },
    {
      step: 'supervisor',
      label: 'Supervisor',
      value: isCurrentUserSupervisor ? data.currentUser?.fullname ?? 'Vos' : data.selectedSupervisor?.fullName ?? null,
      detail: isCurrentUserSupervisor ? 'El pedido se crea aprobado' : null,
    },
  ];

  const stepHeading =
    currentStepKey === 'resource'
      ? '¿Para quién es el pedido?'
      : currentStepKey === 'equipment'
        ? `¿Qué ${resourceNoun.toLowerCase()}?`
        : currentStepKey === 'type'
          ? '¿Qué tipo de pedido?'
          : currentStepKey === 'supervisor'
            ? '¿Quién supervisa el pedido?'
            : currentStepKey === 'confirm'
              ? isCurrentUserSupervisor
                ? 'Revisión del pedido'
                : 'Revisión de la solicitud'
              : steps[currentStep].title;

  const renderCurrentStep = () => {
    switch (currentStepKey) {
      case 'resource':
        return (
          <StepResource isOtherEquipment={data.isOtherEquipment} onChangeKind={handlers.handleChangeResourceKind} />
        );
      case 'equipment':
        return (
          <StepEquipmentSelector
            default_equipment_id={default_equipment_id}
            engineHours={state.engineHours}
            equipmentOpen={state.equipmentOpen}
            filteredEquipment={data.filteredEquipment}
            handleSelectEquipment={handlers.handleSelectEquipment}
            hasOtherEquipmentError={data.hasOtherEquipmentError}
            isLoadingOtherEquipment={data.isLoadingOtherEquipment}
            isOtherEquipment={data.isOtherEquipment}
            kilometer={state.kilometer}
            refetchOtherEquipment={data.refetchOtherEquipment}
            selectedEquipment={data.selectedEquipment}
            selectedEquipmentId={state.selectedEquipmentId}
            setEngineHours={state.setEngineHours}
            setEquipmentOpen={state.setEquipmentOpen}
            setKilometer={state.setKilometer}
            setSearchTerm={state.setSearchTerm}
            totalMatchingResources={data.totalMatchingResources}
          />
        );
      case 'type':
        return (
          <StepRequestType
            handleChangeRequestType={handlers.handleChangeRequestType}
            handleSelectTemplate={handlers.handleSelectTemplate}
            isLoadingTemplates={data.isLoadingTemplates}
            isOtherEquipment={data.isOtherEquipment}
            preventiveDescription={state.preventiveDescription}
            requestType={requestType}
            selectedPreventiveProgramId={state.selectedPreventiveProgramId}
            selectedTemplateId={state.selectedTemplateId}
            setPreventiveDescription={state.setPreventiveDescription}
            setSelectedPreventiveProgramId={state.setSelectedPreventiveProgramId}
            preventivePrograms={data.preventivePrograms}
            isLoadingPreventivePrograms={data.isLoadingPreventivePrograms}
            hasPreventiveProgramsError={data.hasPreventiveProgramsError}
            refetchPreventivePrograms={() => void data.refetchPreventivePrograms()}
            templates={data.templates}
            templatesError={data.templatesError}
            refetchTemplates={() => void data.refetchTemplates()}
            visibleRequestTypes={data.visibleRequestTypes}
          />
        );
      case 'items':
        return requestType === 'manual' ? (
          <StepManualRepairs
            repairs={state.manualRepairs}
            onChange={state.setManualRepairs}
            inputRef={state.manualRepairsRef}
            onDraftStateChange={state.handleManualDraftStateChange}
            disabled={isSubmitting}
            isOtherEquipment={data.isOtherEquipment}
          />
        ) : (
          <StepChecklistItems
            deviationComments={state.deviationComments}
            handleToggleDeviation={handlers.handleToggleDeviation}
            handleUpdateComment={handlers.handleUpdateComment}
            isSubmitting={isSubmitting}
            manualItems={state.manualItems}
            selectedDeviations={state.selectedDeviations}
            selectedTemplate={data.selectedTemplate}
            selectedTemplateId={state.selectedTemplateId}
            setManualItems={state.setManualItems}
          />
        );
      case 'supervisor':
        return (
          <StepSupervisor
            currentUser={data.currentUser}
            isCurrentUserSupervisor={isCurrentUserSupervisor}
            isLoadingCurrentUser={data.isLoadingCurrentUser}
            isLoadingSupervisors={data.isLoadingSupervisors}
            hasSupervisorsError={data.hasSupervisorsError}
            refetchSupervisors={() => void data.refetchSupervisors()}
            selectedSupervisor={data.selectedSupervisor}
            selectedSupervisorId={state.selectedSupervisorId}
            setIsCurrentUserSupervisor={state.setIsCurrentUserSupervisor}
            setSelectedSupervisorId={state.setSelectedSupervisorId}
            setSupervisorOpen={state.setSupervisorOpen}
            skipSupervisorQuestion={skipSupervisorQuestion}
            isOtherEquipment={data.isOtherEquipment}
            supervisorOpen={state.supervisorOpen}
            supervisors={data.supervisors}
          />
        );
      case 'confirm':
        return (
          <StepConfirm
            currentUser={data.currentUser}
            driverFileNumber={driverFileNumber}
            driverName={driverName}
            engineHours={state.engineHours}
            isCurrentUserSupervisor={isCurrentUserSupervisor}
            isOtherEquipment={data.isOtherEquipment}
            kilometer={state.kilometer}
            manualRepairs={state.manualRepairs}
            preventiveDescription={state.preventiveDescription}
            requestType={requestType}
            selectedDeviations={state.selectedDeviations}
            selectedEquipment={data.selectedEquipment}
            selectedPreventiveProgram={data.selectedPreventiveProgram}
            selectedSupervisor={data.selectedSupervisor}
          />
        );
      default:
        return null;
    }
  };

  if (state.completion) {
    return (
      <NewRequestCompletion
        completion={state.completion}
        successRedirectUrl={successRedirectUrl}
        onGoToEquipment={(url) => router.push(url)}
        onLoadAnother={() => state.setCompletion(null)}
      />
    );
  }

  return (
    <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-6">
      <WizardHeader
        steps={headerSteps}
        currentStep={currentStep}
        subtitle={
          data.selectedEquipment && currentStep > steps.findIndex((s) => s.key === 'equipment')
            ? `${resourceNoun} ${data.selectedEquipment.label}`
            : 'Para un equipo o un equipamiento'
        }
        onGoToStep={handleGoToStep}
      />

      <Card aria-busy={isSubmitting} className="min-w-0 pb-0">
        <CardHeader>
          <CardTitle className="text-xl text-balance">{stepHeading}</CardTitle>
        </CardHeader>
        <CardContent>{renderCurrentStep()}</CardContent>

        <Separator />

        <WizardNavigation
          currentStep={currentStep}
          isLastStep={currentStep >= steps.length - 1}
          canAdvance={canAdvance}
          isSubmitting={isSubmitting}
          isCurrentUserSupervisor={isCurrentUserSupervisor}
          onBack={handlers.handleBackStep}
          onNext={handlers.handleAdvanceStep}
          onSubmit={handleSubmit}
        />
      </Card>

      <RequestSummaryPanel steps={steps} currentStep={currentStep} rows={summaryRows} onGoToStep={handleGoToStep} />
    </div>
  );
}
