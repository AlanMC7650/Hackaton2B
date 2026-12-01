import { Router } from 'express';
import { validate } from '@urbanflow/shared';
import type { SimuladorController } from '../controllers/simulador.controller';
import {
  forceDelaySchema,
  forceEmergencySchema,
  horaPicoSchema,
  proveedorParamsSchema,
  unlockScooterSchema,
} from '../schemas/simulador.schema';

export function createSimuladorRouter(controller: SimuladorController): Router {
  const router = Router();

  // Estado y catalogo
  router.get('/status', controller.getStatus);
  router.get('/catalogo', controller.getCatalogo);

  // GPS: control remoto de la demo (HU-02 CA-02)
  router.post('/retraso', validate({ body: forceDelaySchema }), controller.forceDelay);
  router.post('/retraso/reset', controller.resetDelays);
  router.post('/emergencia', validate({ body: forceEmergencySchema }), controller.forceEmergency);
  router.post('/hora-pico', validate({ body: horaPicoSchema }), controller.setHoraPico);

  // NTCIP (HU-02 CA-03)
  router.get('/semaforos', controller.getSemaforos);

  // Proveedores de movilidad compartida (HU-02 CA-04)
  router.get(
    '/proveedores/:proveedor/vehiculos',
    validate({ params: proveedorParamsSchema }),
    controller.listProviderVehicles,
  );
  router.post(
    '/proveedores/:proveedor/desbloquear',
    validate({ params: proveedorParamsSchema, body: unlockScooterSchema }),
    controller.unlockScooter,
  );

  return router;
}
