'use client';

import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { EnhancedDatePicker } from '@/components/ui/enhanced-datepicket';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { MultiSelectCombobox } from '@/components/ui/multi-select-combobox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { YearMonthPicker } from '@/components/ui/year-month-picker';
import { fetchAllDocumentTypes } from '@/features/Documentacion/shared/actions/document-actions';
import {
  renewMultiResourceDocument,
  uploadMultiResourceDocument,
} from '@/features/Documentacion/shared/actions/upload-multiresource-document';
import { Logger } from '@/lib/logger';
import { calculateNameOFDocument, cn } from '@/lib/utils';
import { fetchCurrentCompany } from '@/shared/actions/company.actions';
import type { RenewableDocumentRow } from '@/shared/actions/documents.server';
import {
  getAllDocumentsByIdDocumentTypeCientSide,
  getRenewableDocumentsByType,
} from '@/shared/actions/documents.server';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Check, ChevronsUpDown, Info, Upload } from 'lucide-react';
import moment from 'moment';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { toArgentinaValidityIso } from '../lib/document-dates';
import { DOCUMENT_FILE_ACCEPT, validateDocumentFile } from '../lib/document-file-rules';
import { createUploadMultiDocumentSchema, type UploadMultiDocumentValues } from '../schemas/upload-multi-document';

const logger = new Logger('Documentacion/UploadDocumentMultiForm');

export type MultiResourceKind = 'empleado' | 'equipo';

export interface MultiResourceOption {
  value: string;
  label: string;
  cuit?: string;
}

/** Textos y diferencias de cada tipo de recurso; el resto del formulario es idéntico. */
const RESOURCE_CONFIG = {
  empleado: {
    resourceLabel: 'Empleados',
    one: 'empleado',
    many: 'empleados',
    searchPlaceholder: 'Buscar por nombre o CUIL',
    folder: 'persona',
    existingTable: 'documents_employees',
    errorLog: 'Error al cargar documento multirecurso de empleados',
  },
  equipo: {
    resourceLabel: 'Equipos',
    one: 'equipo',
    many: 'equipos',
    searchPlaceholder: 'Buscar equipo',
    folder: 'equipos',
    existingTable: 'documents_equipment',
    errorLog: 'Error al cargar documento multirecurso de equipos',
  },
} as const;

const MODES = [
  { value: 'upload', label: 'Cargar', description: 'A los que todavía no lo tienen' },
  { value: 'renew', label: 'Renovar', description: 'A los que ya lo tienen' },
] as const;

type AllDocumentTypes = Awaited<ReturnType<typeof fetchAllDocumentTypes>>;

interface UploadDocumentMultiFormProps {
  resource: MultiResourceKind;
  options: MultiResourceOption[];
  allDocumentTypes: AllDocumentTypes;
  currentCompany: Awaited<ReturnType<typeof fetchCurrentCompany>>;
  /** Cierra el panel que contiene el formulario. */
  onClose: () => void;
}

/**
 * Formulario de carga multirrecurso compartido por empleados y equipos. Sube el mismo archivo a N
 * recursos con `uploadMultiResourceDocument` (el servidor arma la ruta y valida perímetro, permisos
 * y aplicabilidad).
 */
export default function UploadDocumentMultiForm({
  resource,
  options,
  allDocumentTypes,
  currentCompany,
  onClose,
}: UploadDocumentMultiFormProps) {
  const config = RESOURCE_CONFIG[resource];
  const countLabel = (n: number) => `${n} ${n === 1 ? config.one : config.many}`;
  /** `upload` = cargar un documento nuevo; `renew` = renovar uno existente en lote. */
  const [mode, setMode] = useState<'upload' | 'renew'>('upload');
  const [selectedFile, setSelectedFile] = useState<File | undefined>(undefined);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [selectedDocumentType, setSelectedDocumentType] = useState<AllDocumentTypes[number] | undefined>(undefined);
  const [selectedResourceDocuments, setSelectedResourceDocuments] = useState<{ applies: string | null }[]>([]);
  /** Filas existentes del tipo elegido (solo modo renovar): qué recursos lo tienen y si están vigentes. */
  const [renewRows, setRenewRows] = useState<RenewableDocumentRow[]>([]);
  /** Qué hacer con los recursos seleccionados que ya tienen el documento vigente. */
  const [validChoice, setValidChoice] = useState<'keep' | 'renew'>('keep');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [typeOpen, setTypeOpen] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();

  const form = useForm<UploadMultiDocumentValues>({
    resolver: zodResolver(
      createUploadMultiDocumentSchema({
        requiresValidity: Boolean(selectedDocumentType?.explired),
        requiresPeriod: Boolean(selectedDocumentType?.is_it_montlhy),
      })
    ),
    defaultValues: { applies: [] },
  });

  /** Deja el formulario limpio (al cambiar de modo). */
  function resetForm() {
    form.reset();
    setSelectedFile(undefined);
    setSelectedDocumentType(undefined);
    setSelectedFileName('');
    setSelectedResourceDocuments([]);
    setRenewRows([]);
    setValidChoice('keep');
  }

  /**
   * Carga las filas existentes de un tipo (modo renovar) y preselecciona sus recursos. Solo los que se pueden elegir en
   * el combo: un recurso dado de baja quedaría seleccionado sin que se vea.
   */
  async function loadRenewRows(typeId: string, period?: string) {
    const selectable = new Set(options.map((option) => option.value));
    const existing = await getRenewableDocumentsByType(
      typeId,
      currentCompany?.[0]?.id ?? '',
      config.existingTable,
      period
    );
    const rows = existing.filter((row) => selectable.has(row.applies));
    setRenewRows(rows);
    form.setValue(
      'applies',
      rows.map((row) => row.applies)
    );
  }

  async function onSubmit(data: UploadMultiDocumentValues) {
    if (!selectedFile) {
      toast.error('Falta elegir el archivo');
      return;
    }
    if (!data.applies?.length) {
      toast.error(`Falta elegir los ${config.many}`);
      return;
    }

    setIsSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('resource', resource);
      fd.append('documentTypeId', data.id_document_types);
      fd.append('appliesIds', JSON.stringify(data.applies));
      if (data.validity) fd.append('validity', data.validity);
      if (data.period) fd.append('period', data.period);
      if (resource === 'equipo' && data.policy_number) fd.append('policyNumber', data.policy_number);

      if (mode === 'renew') {
        // Renovación en lote: reutiliza la fila de cada recurso y archiva el documento anterior.
        fd.append('includeValid', validChoice === 'renew' ? 'true' : 'false');
        const res = await renewMultiResourceDocument(fd);
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        const kept = res.keptValid
          ? ` · ${res.keptValid} ${res.keptValid === 1 ? 'vigente' : 'vigentes'} sin cambios`
          : '';
        toast.success(`Documento renovado en ${countLabel(res.renewed)}${kept}`);
      } else {
        const res = await uploadMultiResourceDocument(fd);
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success(`Documento cargado en ${countLabel(res.updated + res.created)}`);
      }

      // Refrescar la tabla de fondo: invalidar React Query (client-side mode) además
      // de router.refresh() para las tablas del sistema viejo (SSR).
      queryClient.invalidateQueries();
      router.refresh();
      onClose();
    } catch (error) {
      logger.error(config.errorLog, { data: { error } });
      toast.error(error instanceof Error ? error.message : 'No se pudo guardar el documento');
    } finally {
      setIsSubmitting(false);
    }
  }

  /** Recursos seleccionados que hoy ya tienen el documento vigente (para el aviso). */
  const selectedIds = form.watch('applies') ?? [];
  const watchedPeriod = form.watch('period');
  const selectedValidCount = selectedIds.filter(
    (id) => renewRows.find((row) => row.applies === id)?.isCurrent === true
  ).length;
  /** En subir, los recursos del combo que ya tienen el documento salen deshabilitados: se renuevan desde el otro modo. */
  const alreadyLoadedCount = options.filter((option) =>
    selectedResourceDocuments.some((document) => document.applies === option.value)
  ).length;
  /** En renovar solo se listan los recursos que tienen el documento; en subir, todos. */
  const comboboxOptions =
    mode === 'renew' ? options.filter((o) => renewRows.some((row) => row.applies === o.value)) : options;

  /** Abre el selector de archivo, valida tamaño/extensión y muestra el nombre que tendrá el documento. */
  function pickFile(onPath: (path: string) => void) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = DOCUMENT_FILE_ACCEPT;
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const fileError = validateDocumentFile(file);
      if (fileError) {
        toast.error(fileError);
        return;
      }
      setSelectedFile(file);
      const documentName = allDocumentTypes.find((type) => type.id === form.getValues('id_document_types'))?.name;
      const extension = file.name.split('.').pop();
      if (!options.length || !documentName || !extension) return;
      setSelectedFileName(file.name);
      const period = form.getValues('period');
      const validity = form.getValues('validity');
      // El vencimiento se guarda como medianoche argentina: se lee con su propio offset (día argentino).
      const expiredDate = validity ? moment.parseZone(validity).format('DD-MM-YYYY') : null;
      onPath(
        calculateNameOFDocument(
          currentCompany?.[0]?.company_name || '',
          currentCompany?.[0]?.company_cuit || '',
          config.folder,
          documentName,
          expiredDate || period || 'v0',
          extension,
          'multirecursos'
        )
      );
    };
    input.click();
  }

  /** Cuántos cambian de verdad: en renovar, los vigentes no cuentan si se dejan como están. */
  const affectedCount =
    mode === 'renew' && validChoice === 'keep' ? selectedIds.length - selectedValidCount : selectedIds.length;
  const actionLabel = mode === 'renew' ? 'Renovar' : 'Cargar';
  const submitLabel = affectedCount > 0 ? `${actionLabel} en ${countLabel(affectedCount)}` : actionLabel;

  const canPickFile = Boolean(selectedDocumentType) && selectedIds.length > 0;
  const fileHint = selectedFileName
    ? 'Hacé clic para cambiarlo'
    : canPickFile
      ? 'El mismo para todos los elegidos'
      : `Primero elegí el tipo y los ${config.many}`;

  let resourceHint: string;
  if (!selectedDocumentType) resourceHint = 'Primero elegí el tipo de documento.';
  else if (mode === 'upload') {
    resourceHint =
      alreadyLoadedCount > 0
        ? `${alreadyLoadedCount} de ${options.length} ya lo tienen. Para cambiarles el archivo, usá Renovar.`
        : `Ninguno de los ${options.length} lo tiene todavía.`;
  } else if (selectedDocumentType.is_it_montlhy && !watchedPeriod) {
    resourceHint = `Elegí el período para ver qué ${config.many} lo tienen.`;
  } else {
    resourceHint =
      comboboxOptions.length > 0
        ? `${comboboxOptions.length} de ${options.length} lo tienen. Quitá los que no quieras renovar.`
        : `Ninguno lo tiene cargado. Usá Cargar.`;
  }

  return (
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-6">
          <div role="group" aria-label="Qué querés hacer" className="bg-muted grid grid-cols-2 gap-1 rounded-lg p-1">
            {MODES.map(({ value, label, description }) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => {
                  if (mode === value) return;
                  setMode(value);
                  resetForm();
                }}
                className={cn(
                  'focus-visible:ring-ring/50 rounded-md px-3 py-2 text-left outline-none focus-visible:ring-[3px]',
                  mode === value ? 'bg-background shadow-xs' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <span className="block text-sm font-semibold">{label}</span>
                <span className="text-muted-foreground block text-sm">{description}</span>
              </button>
            ))}
          </div>
          <FormField
            control={form.control}
            name="id_document_types"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Tipo de documento</FormLabel>
                <Popover open={typeOpen} onOpenChange={setTypeOpen}>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        type="button"
                        variant="outline"
                        role="combobox"
                        className={cn('w-full justify-between', !field.value && 'text-muted-foreground')}
                      >
                        {field.value
                          ? allDocumentTypes.find((documentType) => documentType.id === field.value)?.name
                          : 'Elegí el tipo de documento'}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
                    <Command>
                      <CommandInput placeholder="Buscar tipo de documento" />
                      <CommandList>
                        <CommandEmpty>Sin resultados</CommandEmpty>
                        <CommandGroup>
                          {allDocumentTypes.map((documentType) => (
                            <CommandItem
                              value={documentType.id}
                              keywords={[documentType.name]}
                              key={documentType.id}
                              onSelect={async (selectedValue) => {
                                setTypeOpen(false);
                                form.setValue('id_document_types', documentType.id);
                                setSelectedDocumentType(documentType);
                                form.setValue('validity', undefined);
                                form.setValue('period', undefined);
                                form.setValue('applies', []);
                                setSelectedFile(undefined);
                                setRenewRows([]);
                                setValidChoice('keep');
                                if (mode === 'renew') {
                                  // El combobox lista solo los que ya tienen el documento, preseleccionados.
                                  setSelectedResourceDocuments([]);
                                  if (!documentType.is_it_montlhy) await loadRenewRows(documentType.id);
                                } else {
                                  const data = await getAllDocumentsByIdDocumentTypeCientSide(
                                    selectedValue,
                                    currentCompany?.[0]?.id ?? '',
                                    config.existingTable
                                  );
                                  setSelectedResourceDocuments(data);
                                }
                              }}
                            >
                              <Check
                                className={cn(
                                  'mr-2 h-4 w-4',
                                  documentType.id === field.value ? 'opacity-100' : 'opacity-0'
                                )}
                              />
                              {documentType.name}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="applies"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{config.resourceLabel}</FormLabel>
                <FormControl>
                  <MultiSelectCombobox
                    showSelectAll
                    selectedResourceDocuments={selectedResourceDocuments}
                    options={comboboxOptions.map((option) => ({
                      value: option.value,
                      label: option.cuit ? `${option.label} - ${option.cuit}` : option.label,
                      ...(option.cuit ? { cuit: option.cuit } : {}),
                    }))}
                    placeholder={`Elegí los ${config.many}`}
                    selectedLabel={(count) => `${countLabel(count)} ${count === 1 ? 'elegido' : 'elegidos'}`}
                    disabled={!selectedDocumentType || (mode === 'renew' && comboboxOptions.length === 0)}
                    searchPlaceholder={config.searchPlaceholder}
                    matchTriggerWidth
                    emptyMessage="Sin resultados"
                    selectedValues={field.value}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormDescription>
                  {resourceHint}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          {mode === 'renew' && selectedValidCount > 0 && (
            <div className="bg-warn-subtle text-warn-subtle-foreground rounded-lg p-4 text-sm">
              <p className="flex items-start gap-2 font-medium">
                <Info className="mt-0.5 size-4 shrink-0" />
                {selectedValidCount === 1
                  ? `1 de los elegidos ya lo tiene vigente.`
                  : `${selectedValidCount} de los elegidos ya lo tienen vigente.`}
              </p>
              <RadioGroup
                value={validChoice}
                onValueChange={(value) => setValidChoice(value === 'renew' ? 'renew' : 'keep')}
                className="mt-3 gap-2"
              >
                <label className="flex items-start gap-2">
                  <RadioGroupItem value="keep" className="mt-0.5" />
                  <span>
                    <strong>Dejarlos como están.</strong> Se renuevan solo los vencidos, rechazados o sin archivo.
                  </span>
                </label>
                <label className="flex items-start gap-2">
                  <RadioGroupItem value="renew" className="mt-0.5" />
                  <span>
                    <strong>Renovarlos también.</strong> El archivo actual queda guardado en Anteriores.
                  </span>
                </label>
              </RadioGroup>
            </div>
          )}
          {selectedDocumentType?.explired && (
            <FormField
              control={form.control}
              name="validity"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Vencimiento</FormLabel>
                  <FormControl>
                    <EnhancedDatePicker
                      date={field.value}
                      setDate={(date) => field.onChange(date ? toArgentinaValidityIso(date) : undefined)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
          {selectedDocumentType?.is_it_montlhy && (
            <FormField
              control={form.control}
              name="period"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Período</FormLabel>
                  <FormControl>
                    <YearMonthPicker
                      // `YYYY-MM` se interpreta como mes local (new Date('2026-10') sería UTC y corre el mes).
                      date={field.value ? moment(field.value, 'YYYY-MM').toDate() : undefined}
                      setDate={(date) => {
                        const value = date ? moment(date).format('YYYY-MM') : undefined;
                        field.onChange(value);
                        // En renovar, el período define qué filas se listan.
                        const typeId = form.getValues('id_document_types');
                        if (mode === 'renew' && typeId) void loadRenewRows(typeId, value);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
          {resource === 'equipo' && selectedDocumentType?.has_policy_number && (
            <FormField
              control={form.control}
              name="policy_number"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>N° de póliza (opcional)</FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
          <FormField
            control={form.control}
            name="document_path"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Archivo</FormLabel>
                <FormControl>
                  <button
                    type="button"
                    disabled={!canPickFile}
                    onClick={() => pickFile(field.onChange)}
                    className="hover:bg-muted/60 focus-visible:ring-ring/50 flex w-full items-center gap-3 rounded-lg border border-dashed p-4 text-left text-sm outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-60"
                  >
                    <span className="bg-muted grid size-10 shrink-0 place-items-center rounded-md">
                      <Upload className="text-muted-foreground size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{selectedFileName || 'Elegir archivo'}</span>
                      <span className="text-muted-foreground block">
                        {fileHint}
                      </span>
                    </span>
                  </button>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          </div>
          <div className="flex justify-end gap-2 border-t px-6 py-4">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={onClose}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="brand" disabled={isSubmitting}>
              {isSubmitting ? 'Guardando…' : submitLabel}
            </Button>
          </div>
        </form>
      </Form>
  );
}
