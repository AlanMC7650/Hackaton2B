import { z } from 'zod';

export const forceDelaySchema = z.object({
  vehiculoId: z.string().min(2),
  retrasoMinutos: z.number().min(6).max(60).default(8),
});

export const forceEmergencySchema = z.object({
  tipoEmergencia: z.enum(['AMBULANCIA', 'BOMBEROS', 'POLICIA']).default('AMBULANCIA'),
  corredorId: z.string().min(2).default('COR-01'),
  lat: z.number().default(-16.4957),
  lng: z.number().default(-68.1336),
});

export const unlockScooterSchema = z.object({
  vehiculoId: z.string().min(2),
  proveedor: z.string().min(2),
  ciudadanoId: z.string().min(2),
  forzarFalla: z.boolean().optional(),
});
