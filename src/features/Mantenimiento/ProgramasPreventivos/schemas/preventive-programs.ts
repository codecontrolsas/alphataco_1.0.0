import { z } from 'zod';

/**
 * Schemas de Programas preventivos (daily 9/12).
 * Módulo SIN directiva: lo comparten las server actions (validación) y el formulario (tipos).
 */

const id = z.string().uuid('Identificador inválido');

export const PROGRAM_TARGETS = ['vehicle', 'other_equipment', 'both'] as const;
export type ProgramTarget = (typeof PROGRAM_TARGETS)[number];

export const PROGRAM_TARGET_LABELS: Record<ProgramTarget, string> = {
  vehicle: 'Equipos',
  other_equipment: 'Equipamientos',
  both: 'Equipos y equipamientos',
};

/** Altas y bajas explícitas: la ausencia de un id nunca significa borrado. */
const idDeltaSchema = z.object({
  add: z.array(id).max(500),
  remove: z.array(id).max(500),
});

export const preventiveProgramInputSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es requerido').max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  applies_to: z.enum(PROGRAM_TARGETS),
  is_active: z.boolean(),
});
export type PreventiveProgramInput = z.infer<typeof preventiveProgramInputSchema>;

export const preventiveProgramItemsSchema = z.object({
  repairTypeIds: z.array(id).max(500),
  groupIds: z.array(id).max(500),
});
export type PreventiveProgramItems = z.infer<typeof preventiveProgramItemsSchema>;

export const preventiveProgramItemsDeltaSchema = z.object({
  repairTypes: idDeltaSchema,
  groups: idDeltaSchema,
});
export type PreventiveProgramItemsDelta = z.infer<typeof preventiveProgramItemsDeltaSchema>;

/** Formulario: un programa sin tareas ni grupos no genera nada al pedirlo. */
export const preventiveProgramFormSchema = preventiveProgramInputSchema
  .extend({
    repair_type_ids: z.array(z.string()),
    group_ids: z.array(z.string()),
  })
  .refine((values) => values.repair_type_ids.length + values.group_ids.length > 0, {
    message: 'Elegí al menos una tarea o un grupo',
    path: ['repair_type_ids'],
  });
export type PreventiveProgramFormValues = z.infer<typeof preventiveProgramFormSchema>;

export const uuidSchema = id;

/** ¿El programa sirve para este tipo de recurso? */
export function programAppliesTo(target: string, resource: 'vehicle' | 'other_equipment'): boolean {
  return target === 'both' || target === resource;
}
