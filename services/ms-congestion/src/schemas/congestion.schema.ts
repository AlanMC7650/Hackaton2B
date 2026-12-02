import { z } from 'zod';

export const congestionQuerySchema = z.object({
  corredorId: z.string().min(2).max(32).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const manualRerouteSchema = z.object({
  vehiculoId: z.string().min(2).max(40).default('BUS-01'),
  linea: z.string().min(2).max(32).default('B-01'),
  corredorId: z.string().min(2).max(32).default('COR-01'),
  conductorId: z.string().optional(),
  motivo: z.string().min(4).max(220).default('Congestion prevista > 75% en corredor principal'),
});
