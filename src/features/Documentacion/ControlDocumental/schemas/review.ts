import { z } from 'zod';

/** Schemas del control documental por cliente: los usan las acciones de servidor y los formularios. */

export const REVIEW_DECISIONS = ['present', 'approve', 'reject'] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

export const reviewDocumentsSchema = z
  .object({
    kind: z.enum(['Persona', 'Equipos']),
    /** Pares documento y cliente sobre los que se decide. */
    documents: z
      .array(
        z.object({
          id: z.string().uuid(),
          customerId: z.string().uuid(),
          /** Momento de la carga que se está mirando: si el archivo cambió mientras tanto, no se decide sobre él. */
          uploadedAt: z.string().datetime(),
        })
      )
      .min(1)
      .max(500),
    decision: z.enum(REVIEW_DECISIONS),
    /** Motivo del rechazo. */
    reason: z.string().trim().max(500).optional(),
    /** A quién se presentó (cliente o estudio auditor). */
    presentedTo: z.string().trim().max(120).optional(),
  })
  .refine((v) => v.decision !== 'reject' || Boolean(v.reason), {
    message: 'Escribí el motivo del rechazo',
    path: ['reason'],
  });
export type ReviewDocumentsInput = z.infer<typeof reviewDocumentsSchema>;

/** Qué hacer con lo ya cargado al encender el control. */
export const EXISTING_DOCUMENTS = ['approve', 'pending'] as const;
export type ExistingDocuments = (typeof EXISTING_DOCUMENTS)[number];

export const documentControlSchema = z.discriminatedUnion('enabled', [
  z.object({ enabled: z.literal(true), existing: z.enum(EXISTING_DOCUMENTS) }),
  z.object({ enabled: z.literal(false) }),
]);
export type DocumentControlInput = z.infer<typeof documentControlSchema>;
