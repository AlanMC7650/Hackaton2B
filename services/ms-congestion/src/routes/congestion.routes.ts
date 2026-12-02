import { Router } from 'express';
import { validate } from '@urbanflow/shared';
import type { CongestionController } from '../controllers/congestion.controller';
import {
  congestionQuerySchema,
  manualRerouteSchema,
} from '../schemas/congestion.schema';

export function createCongestionRouter(controller: CongestionController): Router {
  const router = Router();

  router.get('/status', controller.getOverview);
  router.get(
    '/predicciones',
    validate({ query: congestionQuerySchema }),
    controller.listPredictions,
  );
  router.get(
    '/reenrutamientos',
    validate({ query: congestionQuerySchema }),
    controller.listReroutes,
  );
  router.get('/historicos', controller.getHistoricals);
  router.post('/predecir', controller.triggerPrediction);
  router.post(
    '/reenrutar',
    validate({ body: manualRerouteSchema }),
    controller.triggerManualReroute,
  );

  return router;
}
