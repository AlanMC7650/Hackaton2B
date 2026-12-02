import { z } from 'zod';

export const semaforosQuerySchema = z.object({
  corredorId: z.string().trim().min(1).max(32).optional(),
  modoPrioridad: z.enum(['NORMAL', 'BUS_RETRASADO', 'EMERGENCIA']).optional(),
});

export const comandosQuerySchema = z.object({
  corredorId: z.string().trim().min(1).max(32).optional(),
  semaforoId: z.string().trim().min(1).max(32).optional(),
  prioridad: z.enum(['EMERGENCIA', 'BUS_RETRASADO']).optional(),
  estado: z.enum(['ENVIADO', 'ACEPTADO', 'RECHAZADO', 'FALLIDO']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export const manualComandoBodySchema = z
  .object({
    semaforoId: z.string().trim().min(1).max(32).optional(),
    corredorId: z.string().trim().min(1).max(32).optional(),
    prioridad: z.enum(['EMERGENCIA', 'BUS_RETRASADO']),
    accion: z.enum(['EXTENDER_VERDE', 'CAMBIO_INMEDIATO_VERDE']).optional(),
    duracionSegundos: z.coerce.number().int().min(10).max(120).optional(),
  })
  .refine((data) => Boolean(data.semaforoId || data.corredorId), {
    message: 'Debe especificar semaforoId o corredorId',
    path: ['semaforoId'],
  });

export const semaforoParamsSchema = z.object({
  id: z.string().trim().min(1).max(32),
});
