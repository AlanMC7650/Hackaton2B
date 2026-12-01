import { Router } from 'express';
import { requireRoles, validate } from '@urbanflow/shared';
import type { PagosController } from '../controllers/pagos.controller';
import { pagosQuerySchema, recargaSchema, tarifaSchema, viajeSchema } from '../schemas/pagos.schema';

export function createPagosRouter(controller: PagosController): Router {
  const router = Router();
  const ciudadano = requireRoles('CIUDADANO');
  const operador = requireRoles('OPERADOR');
  router.get('/status', validate({ query: pagosQuerySchema }), controller.getOverview);
  router.get('/monedero', ciudadano, controller.wallet);
  router.post('/recargas', ciudadano, validate({ body: recargaSchema }), controller.recargar);
  router.post('/viajes', ciudadano, validate({ body: viajeSchema }), controller.cobrar);
  router.get('/tarifas', requireRoles('CIUDADANO', 'OPERADOR'), controller.tarifas);
  router.get('/tarifas/historial', operador, controller.historial);
  router.post('/tarifas', operador, validate({ body: tarifaSchema }), controller.cambiarTarifa);
  return router;
}
