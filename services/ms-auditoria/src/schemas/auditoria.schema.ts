import { z } from 'zod';

export const auditTopicSchema = z.enum(['bus.reenrutado', 'tarifa.cambiada']);
const fecha = z.string().date();
export const auditoriaQuerySchema = z.object({
  tipo: auditTopicSchema.optional(),
  trimestre: z.string().regex(/^\d{4}-Q[1-4]$/).optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
}).refine(({ desde, hasta }) => !desde || !hasta || desde <= hasta, 'La fecha inicial debe preceder a la final');

const base = z.object({
  eventId: z.string().min(1),
  timestamp: z.string().datetime({ offset: true }),
  source: z.string().min(1),
}).passthrough();

export const reenrutadoSchema = base.extend({ actor: z.string().min(1) });
export const tarifaEventoSchema = base.extend({ cambiadoPor: z.string().min(1) });

export type FiltrosAuditoria = z.infer<typeof auditoriaQuerySchema>;
export type TipoAuditoria = z.infer<typeof auditTopicSchema>;
