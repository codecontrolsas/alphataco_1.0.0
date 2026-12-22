import { document_applies } from '@/generated/prisma/enums';
import { z } from 'zod';
import { DOCUMENT_CATEGORIES } from '../../shared/lib/document-categories';

/** Schema del formulario del modal de tipos de documento (validación de cliente; el servidor valida con `document-type.schema.ts`). */
export const documentTypeFormSchema = z.object({
  name: z.string().min(1, 'El nombre es requerido'),
  applies: z.nativeEnum(document_applies),
  equipment_type: z.string().optional().nullable(),
  mandatory: z.boolean(),
  explired: z.boolean(),
  is_it_montlhy: z.boolean(),
  private: z.boolean(),
  down_document: z.boolean(),
  // Ticket 505: habilita el tipo en el checklist de documentos de un candidato
  available_for_pre_file: z.boolean(),
  multiresource: z.boolean(),
  has_policy_number: z.boolean(),
  /** Bloque del legajo. Vacío = se sugiere por el nombre. */
  category: z.enum(DOCUMENT_CATEGORIES).nullable(),
  // Ticket 962: tipos que lo reemplazan cuando están cargados y vigentes
  replaced_by_type_ids: z.array(z.string()),
  description: z.string().optional(),
});

export type DocumentTypeFormValues = z.infer<typeof documentTypeFormSchema>;
