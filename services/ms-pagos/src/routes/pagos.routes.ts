import { Router } from 'express';
import { validate } from '@urbanflow/shared';
import type { PagosController } from '../controllers/pagos.controller';
import { pagosQuerySchema } from '../schemas/pagos.schema';

export function createPagosRouter(controller: PagosController): Router {
  const router = Router();

  router.get('/status', validate({ query: pagosQuerySchema }), controller.getOverview);

  return router;
}
