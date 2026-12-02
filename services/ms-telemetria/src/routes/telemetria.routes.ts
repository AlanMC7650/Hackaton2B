import { Router } from 'express';
import { validate } from '@urbanflow/shared';
import type { TelemetriaController } from '../controllers/telemetria.controller';
import {
  manualPosicionSchema,
  paradaParamsSchema,
  vehiculosQuerySchema,
} from '../schemas/telemetria.schema';

export function createTelemetriaRouter(controller: TelemetriaController): Router {
  const router = Router();

  router.get('/status', controller.getOverview);
  router.get(
    '/vehiculos',
    validate({ query: vehiculosQuerySchema }),
    controller.listVehicles,
  );
  router.get('/paradas', controller.listStops);
  router.get(
    '/paradas/:paradaId/llegadas',
    validate({ params: paradaParamsSchema }),
    controller.getArrivalsByStop,
  );
  router.get('/llegadas-resumen', controller.getLiveArrivalsSummary);
  router.get('/alertas-retraso', controller.listDelayAlerts);
  router.get('/compactacion', controller.getCompactionInfo);
  router.post(
    '/posiciones',
    validate({ body: manualPosicionSchema }),
    controller.ingestManualPosition,
  );

  return router;
}
