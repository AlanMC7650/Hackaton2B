import { z } from 'zod';

export const movilidadQuerySchema = z.object({
  tipo: z.enum(['SCOOTER', 'BICICLETA']).optional(),
  estado: z.enum(['DISPONIBLE', 'RESERVADO', 'EN_USO', 'DANADO']).optional(),
  zona: z.string().min(1).max(120).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const vehiculoIdParamSchema = z.object({
  id: z.string().min(1),
});

export const reservarVehiculoSchema = z.object({
  ciudadanoId: z.string().min(1).max(100).optional(),
  minutosReserva: z.coerce.number().int().min(1).max(30).default(10),
});

export const desbloquearVehiculoSchema = z.object({
  ciudadanoId: z.string().min(1).max(100).optional(),
  forzarFalla: z.boolean().optional(),
});

export const finalizarViajeSchema = z.object({
  zonaDestino: z.string().min(2).max(120).optional(),
  bateriaConsumida: z.coerce.number().int().min(0).max(50).optional(),
});

export const reportarDanioSchema = z.object({
  ciudadanoId: z.string().min(1).max(100).optional(),
  categoria: z.enum(['FRENOS', 'BATERIA', 'RUEDA', 'MANILLAR', 'OTRO']).default('OTRO'),
  descripcion: z.string().min(5).max(500),
});
