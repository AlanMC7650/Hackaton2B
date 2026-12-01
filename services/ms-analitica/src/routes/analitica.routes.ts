import { Router } from 'express';
import { validate } from '@urbanflow/shared';
import type { AnaliticaController } from '../controllers/analitica.controller';
import { analiticaQuerySchema } from '../schemas/analitica.schema';

export function createAnaliticaRouter(controller: AnaliticaController): Router {
  const router = Router();

  router.get('/status', validate({ query: analiticaQuerySchema }), controller.getOverview);

  return router;
}
