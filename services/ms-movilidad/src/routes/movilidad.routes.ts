import { Router } from 'express';
import { validate } from '@urbanflow/shared';
import type { MovilidadController } from '../controllers/movilidad.controller';
import {
  desbloquearVehiculoSchema,
  finalizarViajeSchema,
  movilidadQuerySchema,
  reportarDanioSchema,
  reservarVehiculoSchema,
  vehiculoIdParamSchema,
} from '../schemas/movilidad.schema';

export function createMovilidadRouter(controller: MovilidadController): Router {
  const router = Router();

  router.get('/status', controller.getOverview);
  router.get('/vehiculos', validate({ query: movilidadQuerySchema }), controller.listarVehiculos);
  router.post(
    '/vehiculos/:id/reservar',
    validate({ params: vehiculoIdParamSchema, body: reservarVehiculoSchema }),
    controller.reservar,
  );
  router.post(
    '/vehiculos/:id/desbloquear',
    validate({ params: vehiculoIdParamSchema, body: desbloquearVehiculoSchema }),
    controller.desbloquear,
  );
  router.post(
    '/vehiculos/:id/finalizar',
    validate({ params: vehiculoIdParamSchema, body: finalizarViajeSchema }),
    controller.finalizar,
  );
  router.post(
    '/vehiculos/:id/danios',
    validate({ params: vehiculoIdParamSchema, body: reportarDanioSchema }),
    controller.reportarDanio,
  );
  router.post(
    '/vehiculos/:id/reparar',
    validate({ params: vehiculoIdParamSchema }),
    controller.reparar,
  );

  return router;
}
