import { Router } from 'express';
import { requireRoles, validate } from '@urbanflow/shared';
import type { NotificacionesController } from '../controllers/notificaciones.controller';
import {
  iniciarViajeBodySchema,
  notificacionesQuerySchema,
  notificacionParamsSchema,
  registrarUbicacionBodySchema,
  simularEventoBodySchema,
  viajeParamsSchema,
} from '../schemas/notificaciones.schema';

export function createNotificacionesRouter(controller: NotificacionesController): Router {
  const router = Router();

  router.get('/status', controller.getOverview);

  router.get(
    '/stream',
    requireRoles('CIUDADANO', 'CONDUCTOR', 'OPERADOR'),
    controller.streamEvents,
  );

  router.get(
    '/viajes/activo',
    requireRoles('CIUDADANO', 'CONDUCTOR', 'OPERADOR'),
    controller.getActiveTrip,
  );

  router.post(
    '/viajes/iniciar',
    requireRoles('CIUDADANO', 'CONDUCTOR', 'OPERADOR'),
    validate({ body: iniciarViajeBodySchema }),
    controller.startTrip,
  );

  router.post(
    '/viajes/:id/ubicacion',
    requireRoles('CIUDADANO', 'CONDUCTOR', 'OPERADOR'),
    validate({ params: viajeParamsSchema, body: registrarUbicacionBodySchema }),
    controller.recordLocation,
  );

  router.post(
    '/viajes/:id/finalizar',
    requireRoles('CIUDADANO', 'CONDUCTOR', 'OPERADOR'),
    validate({ params: viajeParamsSchema }),
    controller.finishTrip,
  );

  router.get(
    '/notificaciones',
    requireRoles('CIUDADANO', 'CONDUCTOR', 'OPERADOR'),
    validate({ query: notificacionesQuerySchema }),
    controller.listNotificaciones,
  );

  router.patch(
    '/notificaciones/:id/leer',
    requireRoles('CIUDADANO', 'CONDUCTOR', 'OPERADOR'),
    validate({ params: notificacionParamsSchema }),
    controller.markAsRead,
  );

  router.get(
    '/privacidad/zonas',
    requireRoles('CIUDADANO', 'CONDUCTOR', 'OPERADOR', 'ANALISTA', 'AUDITOR'),
    controller.listAnonymizedZones,
  );

  router.post(
    '/eventos/simular',
    requireRoles('CIUDADANO', 'CONDUCTOR', 'OPERADOR'),
    validate({ body: simularEventoBodySchema }),
    controller.simulateKafkaAlert,
  );

  return router;
}
