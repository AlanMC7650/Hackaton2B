import { Router } from 'express';
import { validate } from '@urbanflow/shared';
import type { SemaforosController } from '../controllers/semaforos.controller';
import { semaforosQuerySchema } from '../schemas/semaforos.schema';

export function createSemaforosRouter(controller: SemaforosController): Router {
  const router = Router();

  router.get('/status', validate({ query: semaforosQuerySchema }), controller.getOverview);

  return router;
}
