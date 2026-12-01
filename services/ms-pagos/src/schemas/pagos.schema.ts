import { z } from 'zod';

export const pagosQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

const monto = z.number().int().min(1).max(1_000_000);
const ref = z.string().uuid();
const modo = z.enum(['BUS', 'METRO', 'SCOOTER']);
export const recargaSchema = z.object({ id: ref, centavos: monto });
export const viajeSchema = z.object({
  id: ref,
  medio: z.enum(['APP', 'NFC', 'QR']),
  tramos: z.array(z.object({
    modo,
    minutos: z.number().int().min(0).max(1440),
  })).min(1).max(20),
  corredorId: z.string().trim().min(1).max(120).optional(),
  co2EvitadoGramos: z.number().int().min(0).max(1_000_000).default(0),
}).refine(
  ({ tramos }) => tramos[0].minutos === 0 && tramos.every((t, i) => i === 0 || t.minutos >= tramos[i - 1].minutos),
  'Los tramos deben comenzar en 0 y estar ordenados por minuto',
);
export const tarifaSchema = z.object({
  modo: z.enum(['BUS', 'METRO', 'SCOOTER', 'TRANSBORDO']),
  centavos: monto.min(0),
  motivo: z.string().trim().max(200).optional(),
});
export type Recarga = z.infer<typeof recargaSchema>;
export type Viaje = z.infer<typeof viajeSchema>;
export type TarifaNueva = z.infer<typeof tarifaSchema>;
export type ModoTarifa = TarifaNueva['modo'];
