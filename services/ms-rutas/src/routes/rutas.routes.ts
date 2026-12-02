import { Router } from 'express';
import { validate } from '@urbanflow/shared';
import type { RutasController } from '../controllers/rutas.controller';
import {
  paradasQuerySchema,
  planificarRutaSchema,
} from '../schemas/rutas.schema';

export function createRutasRouter(controller: RutasController): Router {
  const router = Router();

  router.get('/status', controller.getOverview);
  router.get(
    '/paradas',
    validate({ query: paradasQuerySchema }),
    controller.listParadas,
  );
  router.get(
    '/planificar',
    validate({ query: planificarRutaSchema }),
    controller.planificarGet,
  );
  router.post(
    '/planificar',
    validate({ body: planificarRutaSchema }),
    controller.planificarPost,
  );
  router.post('/seed', controller.reseed);

  return router;
}
