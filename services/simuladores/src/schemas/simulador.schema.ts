import { z } from 'zod';

const corredorId = z.enum(['COR-01', 'COR-02', 'COR-03', 'COR-04', 'COR-05']);

export const forceDelaySchema = z.object({
  vehiculoId: z.string().min(2),
  retrasoMinutos: z.number().min(1).max(60).default(8),
});

export const forceEmergencySchema = z.object({
  tipoEmergencia: z.enum(['AMBULANCIA', 'BOMBEROS', 'POLICIA']).default('AMBULANCIA'),
  corredorId: corredorId.default('COR-01'),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

export const horaPicoSchema = z.object({
  corredorId: corredorId.default('COR-01'),
  activo: z.boolean(),
});

export const proveedorParamsSchema = z.object({
  proveedor: z.string().min(2).max(30),
});

export const unlockScooterSchema = z.object({
  vehiculoId: z.string().min(2),
  proveedor: z.string().min(2).optional(),
  ciudadanoId: z.string().min(2).optional(),
  forzarFalla: z.boolean().optional(),
});
