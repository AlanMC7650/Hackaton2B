import { z } from 'zod';

export const analiticaQuerySchema = z.object({
  granularity: z.enum(['minuto', 'hora']).optional(),
  corredorId: z.string().min(2).max(32).optional(),
  limit: z.coerce.number().int().min(1).max(120).optional(),
});
