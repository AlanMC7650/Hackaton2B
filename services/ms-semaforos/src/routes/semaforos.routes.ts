import { Router } from 'express';
import { requireRoles, validate } from '@urbanflow/shared';
import type { SemaforosController } from '../controllers/semaforos.controller';
import {
  comandosQuerySchema,
  manualComandoBodySchema,
  semaforoParamsSchema,
  semaforosQuerySchema,
} from '../schemas/semaforos.schema';

export function createSemaforosRouter(controller: SemaforosController): Router {
  const router = Router();

  router.get('/status', controller.getOverview);

  router.get(
    '/semaforos',
    requireRoles('OPERADOR'),
    validate({ query: semaforosQuerySchema }),
    controller.listSemaforos,
  );

  router.get(
    '/comandos',
    requireRoles('OPERADOR'),
    validate({ query: comandosQuerySchema }),
    controller.listComandos,
  );

  router.post(
    '/comandos/manual',
    requireRoles('OPERADOR'),
    validate({ body: manualComandoBodySchema }),
    controller.dispatchManualCommand,
  );

  router.post(
    '/semaforos/:id/normalizar',
    requireRoles('OPERADOR'),
    validate({ params: semaforoParamsSchema }),
    controller.normalizarSemaforo,
  );

  return router;
}
