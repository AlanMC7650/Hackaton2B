import { z } from 'zod';

export const vehiculosQuerySchema = z.object({
  tipo: z.enum(['SCOOTER', 'BICICLETA']).optional(),
  estado: z.enum(['DISPONIBLE', 'RESERVADO', 'EN_USO', 'DANADO']).optional(),
  zona: z.string().trim().min(1).max(64).optional(),
  soloDisponibles: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => v === true || v === 'true')
    .optional(),
});

export const crearReservaBodySchema = z.object({
  vehiculoId: z.string().trim().min(1).max(32),
});

export const reservaParamsSchema = z.object({
  id: z.string().uuid('El ID de reserva debe ser un UUID valido'),
});

export const desbloquearReservaBodySchema = z
  .object({
    forzarFalla: z.boolean().optional(),
  })
  .optional()
  .default({});

export const vehiculoParamsSchema = z.object({
  id: z.string().trim().min(1).max(32),
});

export const reporteDanioBodySchema = z.object({
  tipoDanio: z.enum(['FRENOS', 'BATERIA', 'RUEDA', 'CANDADO_IOT', 'ESTRUCTURA', 'OTRO']),
  severidad: z.enum(['BAJA', 'MEDIA', 'ALTA']).default('MEDIA'),
  descripcion: z.string().trim().min(5, 'Describe el danio con al menos 5 caracteres').max(500),
});
