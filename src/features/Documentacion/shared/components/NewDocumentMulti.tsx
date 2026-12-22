'use client';

import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { StateBlock } from '@/shared/components/common/StateBlock';
import { useQuery } from '@tanstack/react-query';
import { Files } from 'lucide-react';
import { useState } from 'react';
import { getMultiDocumentUploadData } from '../actions/multi-upload-data.server';
import UploadDocumentMultiForm from './UploadDocumentMultiForm';

/**
 * Panel de carga multirrecurso. Sus datos (empleados o equipos, tipos, empresa) se piden al abrirlo y
 * se vuelven a pedir cada vez (sin caché): nunca ofrece un recurso o un tipo desactualizado, y la lista
 * de documentos no paga esa carga si nadie abre el panel.
 */
function NewDocumentMulti({ onlyEmployees, onlyEquipment }: { onlyEmployees?: boolean; onlyEquipment?: boolean }) {
  const [open, setOpen] = useState(false);
  // La carga se abre siempre desde una lista de personal o de equipos: nunca de las dos a la vez.
  const showEquipment = Boolean(onlyEquipment) && !onlyEmployees;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['multi-document-upload-data', Boolean(onlyEmployees), Boolean(onlyEquipment)],
    queryFn: () => getMultiDocumentUploadData({ onlyEmployees, onlyEquipment }),
    enabled: open,
    staleTime: 0,
    gcTime: 0,
  });

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button type="button" variant="brand">
          <Files className="size-4" />
          Documento para varios
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full gap-0 p-0 sm:max-w-xl">
        <SheetHeader className="border-b px-6 py-4 pr-12">
          <SheetTitle>Un documento para varios {showEquipment ? 'equipos' : 'empleados'}</SheetTitle>
          <SheetDescription>El mismo archivo queda guardado en el legajo de cada uno.</SheetDescription>
        </SheetHeader>
        {isLoading && (
          <div className="space-y-4 p-6" role="status" aria-label="Cargando datos del formulario">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}
        {isError && (
          <StateBlock
            variant="error"
            title="No se pudieron cargar los datos"
            description="Revisá la conexión y probá de nuevo."
            action={
              <Button type="button" variant="outline" onClick={() => refetch()}>
                Reintentar
              </Button>
            }
          />
        )}
        {data && (
          <UploadDocumentMultiForm
            resource={showEquipment ? 'equipo' : 'empleado'}
            options={showEquipment ? data.equipments : data.employees}
            allDocumentTypes={showEquipment ? data.equipmentDocumentTypes : data.employeeDocumentTypes}
            currentCompany={data.currentCompany}
            onClose={() => setOpen(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

export default NewDocumentMulti;
