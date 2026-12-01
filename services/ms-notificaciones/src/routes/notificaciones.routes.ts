import { Router } from 'express';
import { validate } from '@urbanflow/shared';
import type { NotificacionesController } from '../controllers/notificaciones.controller';
import { notificacionesQuerySchema } from '../schemas/notificaciones.schema';

export function createNotificacionesRouter(controller: NotificacionesController): Router {
  const router = Router();

  router.get('/status', validate({ query: notificacionesQuerySchema }), controller.getOverview);

  return router;
}
