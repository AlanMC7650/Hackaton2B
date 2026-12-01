import { Router } from 'express';
import { validate } from '@urbanflow/shared';
import type { RutasController } from '../controllers/rutas.controller';
import { rutasQuerySchema } from '../schemas/rutas.schema';

export function createRutasRouter(controller: RutasController): Router {
  const router = Router();

  router.get('/status', validate({ query: rutasQuerySchema }), controller.getOverview);

  return router;
}
