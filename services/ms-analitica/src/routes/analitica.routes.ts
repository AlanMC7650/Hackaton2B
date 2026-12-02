import { Router } from 'express';
import { validate } from '@urbanflow/shared';
import type { AnaliticaController } from '../controllers/analitica.controller';
import { analiticaQuerySchema } from '../schemas/analitica.schema';

export function createAnaliticaRouter(controller: AnaliticaController): Router {
  const router = Router();

  router.get('/status', controller.getOverview);
  router.get('/kpis', validate({ query: analiticaQuerySchema }), controller.getKpis);
  router.get('/series', validate({ query: analiticaQuerySchema }), controller.getSeries);

  return router;
}
