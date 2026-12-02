import { z } from 'zod';

export const vehiculosQuerySchema = z.object({
  tipo: z.enum(['BUS', 'METRO']).optional(),
  corredorId: z.string().min(2).max(32).optional(),
  soloRetrasados: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const paradaParamsSchema = z.object({
  paradaId: z.string().min(2).max(32),
});

export const manualPosicionSchema = z.object({
  vehiculoId: z.string().min(2).max(40),
  tipo: z.enum(['BUS', 'METRO']),
  linea: z.string().min(1).max(32),
  corredorId: z.string().min(2).max(32),
  conductorId: z.string().optional(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  velocidadKmh: z.number().min(0).max(160),
  proximaParadaId: z.string().min(2).max(32),
  distanciaProximaParadaM: z.number().min(0).max(50000),
  retrasoSegundos: z.number().int().min(0).default(0),
  ocupacionPorcentaje: z.number().int().min(0).max(100).default(50),
});
