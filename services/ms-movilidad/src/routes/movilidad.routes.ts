import { Router } from 'express';
import { validate } from '@urbanflow/shared';
import type { MovilidadController } from '../controllers/movilidad.controller';
import { movilidadQuerySchema } from '../schemas/movilidad.schema';

export function createMovilidadRouter(controller: MovilidadController): Router {
  const router = Router();

  router.get('/status', validate({ query: movilidadQuerySchema }), controller.getOverview);

  return router;
}
