import { z } from 'zod';

export const movilidadQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional(),
});
