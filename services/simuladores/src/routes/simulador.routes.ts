import { Router } from 'express';
import { validate } from '@urbanflow/shared';
import type { SimuladorController } from '../controllers/simulador.controller';
import {
  forceDelaySchema,
  forceEmergencySchema,
  unlockScooterSchema,
} from '../schemas/simulador.schema';

export function createSimuladorRouter(controller: SimuladorController): Router {
  const router = Router();

  router.get('/status', controller.getStatus);
  router.post('/retraso', validate({ body: forceDelaySchema }), controller.forceDelay);
  router.post('/emergencia', validate({ body: forceEmergencySchema }), controller.forceEmergency);
  router.post(
    '/proveedores/scooters/desbloquear',
    validate({ body: unlockScooterSchema }),
    controller.unlockScooter,
  );

  return router;
}
