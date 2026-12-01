import { z } from 'zod';

export const telemetriaQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional(),
});
