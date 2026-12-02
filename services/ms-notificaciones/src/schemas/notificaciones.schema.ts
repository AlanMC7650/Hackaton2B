import { z } from 'zod';

export const iniciarViajeBodySchema = z.object({
  linea: z.string().trim().min(1).max(32),
  corredorId: z.string().trim().min(1).max(32),
  zonaOrigen: z.string().trim().min(2).max(64),
  vehiculoId: z.string().trim().min(1).max(32).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});

export const viajeParamsSchema = z.object({
  id: z.string().uuid('El ID del viaje debe ser un UUID valido'),
});

export const registrarUbicacionBodySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  zona: z.string().trim().min(2).max(64),
});

export const notificacionParamsSchema = z.object({
  id: z.string().uuid('El ID de la notificacion debe ser un UUID valido'),
});

export const notificacionesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(40),
});

export const simularEventoBodySchema = z.object({
  tipo: z.enum(['BUS_REENRUTADO', 'CONGESTION_PREVISTA']),
  corredorId: z.string().trim().min(1).max(32),
  linea: z.string().trim().min(1).max(32).default('B-01'),
  vehiculoId: z.string().trim().min(1).max(32).default('BUS-01'),
  severidad: z.enum(['MEDIA', 'ALTA', 'CRITICA']).default('ALTA'),
  motivo: z.string().trim().min(3).max(200).optional(),
});
