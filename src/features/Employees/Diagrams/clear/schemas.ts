import { z } from 'zod';
import { uuidLike } from '../lib/diagram-ids';
import { MASSIVE_MAX_EMPLOYEES, MASSIVE_MAX_RANGES } from '../lib/massive-limits';
import { dateToIsoDay, findRangesIssue } from '../lib/massive-ranges';
import { calendarRangeSchema, employeeOptionSchema, isoRangeSchema } from '../load/schemas';
import { CLEAR_MAX_LOOSE_DAYS, CLEAR_MAX_TOTAL_DAYS } from './lib/clear-limits';

/** Esquemas de la limpieza de diagramas. Sin directiva: los comparten el formulario y las server actions. */

/** Formulario: a quiénes, qué días (rangos o días sueltos) y qué tipos de novedad. */
export const clearFormSchema = z
  .object({
    employeeScope: z.enum(['some', 'all']),
    employees: z
      .array(employeeOptionSchema)
      .max(MASSIVE_MAX_EMPLOYEES, `Máximo ${MASSIVE_MAX_EMPLOYEES} empleados por limpieza`),
    dateMode: z.enum(['ranges', 'days']),
    dateRanges: z.array(calendarRangeSchema),
    days: z.array(z.date()),
    typeScope: z.enum(['all', 'some']),
    diagramTypeIds: z.array(z.string()),
  })
  .superRefine((data, ctx) => {
    if (data.employeeScope === 'some' && data.employees.length === 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Elegí al menos un empleado', path: ['employees'] });
    }

    if (data.dateMode === 'ranges') {
      const issue = findRangesIssue(
        data.dateRanges.map((range) => ({ from: dateToIsoDay(range.from), to: dateToIsoDay(range.to) })),
        { maxRanges: MASSIVE_MAX_RANGES, maxTotalDays: CLEAR_MAX_TOTAL_DAYS }
      );
      if (issue) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: issue.message,
          path: issue.index === null ? ['dateRanges'] : ['dateRanges', issue.index],
        });
      }
    } else if (data.days.length === 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Marcá al menos un día en el calendario', path: ['days'] });
    } else if (data.days.length > CLEAR_MAX_LOOSE_DAYS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Máximo ${CLEAR_MAX_LOOSE_DAYS} días sueltos: para más, usá rangos de fechas`,
        path: ['days'],
      });
    }

    if (data.typeScope === 'some' && data.diagramTypeIds.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Elegí al menos un tipo de novedad',
        path: ['diagramTypeIds'],
      });
    }
  });

export type ClearFormValues = z.infer<typeof clearFormSchema>;

/**
 * Lo que viaja al servidor. «Todos» va siempre explícito como `null`: una lista vacía es un error y nunca se
 * interpreta como «borrar todo».
 */
export const clearParamsSchema = z.object({
  /** `null` = todos los empleados activos. */
  employeeIds: z.array(uuidLike).min(1).max(MASSIVE_MAX_EMPLOYEES).nullable(),
  ranges: z.array(isoRangeSchema).min(1).max(CLEAR_MAX_LOOSE_DAYS),
  /** `null` = todos los tipos de novedad. */
  diagramTypeIds: z.array(uuidLike).min(1).max(500).nullable(),
});

export type ClearParams = z.infer<typeof clearParamsSchema>;
