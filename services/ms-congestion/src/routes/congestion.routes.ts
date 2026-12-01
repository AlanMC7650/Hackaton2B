import { Router } from 'express';
import { validate } from '@urbanflow/shared';
import type { CongestionController } from '../controllers/congestion.controller';
import { congestionQuerySchema } from '../schemas/congestion.schema';

export function createCongestionRouter(controller: CongestionController): Router {
  const router = Router();

  router.get('/status', validate({ query: congestionQuerySchema }), controller.getOverview);

  return router;
}
