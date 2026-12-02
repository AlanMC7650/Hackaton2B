import { z } from 'zod';

export const paradasQuerySchema = z.object({
  zona: z.string().min(2).max(40).optional(),
});

export const planificarRutaSchema = z
  .object({
    origen: z.string().min(2).max(32),
    destino: z.string().min(2).max(32),
  })
  .refine((data) => data.origen !== data.destino, {
    message: 'El origen y el destino deben ser paradas distintas',
    path: ['destino'],
  });
