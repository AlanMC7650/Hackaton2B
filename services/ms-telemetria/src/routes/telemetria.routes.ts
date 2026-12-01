import { Router } from 'express';
import { validate } from '@urbanflow/shared';
import type { TelemetriaController } from '../controllers/telemetria.controller';
import { telemetriaQuerySchema } from '../schemas/telemetria.schema';

export function createTelemetriaRouter(controller: TelemetriaController): Router {
  const router = Router();

  router.get('/status', validate({ query: telemetriaQuerySchema }), controller.getOverview);

  return router;
}
