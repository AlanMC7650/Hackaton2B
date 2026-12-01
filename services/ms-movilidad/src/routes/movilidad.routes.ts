import { Router } from 'express';
import { requireRoles, validate } from '@urbanflow/shared';
import type { MovilidadController } from '../controllers/movilidad.controller';
import {
  crearReservaBodySchema,
  desbloquearReservaBodySchema,
  reporteDanioBodySchema,
  reservaParamsSchema,
  vehiculoParamsSchema,
  vehiculosQuerySchema,
} from '../schemas/movilidad.schema';

export function createMovilidadRouter(controller: MovilidadController): Router {
  const router = Router();

  router.get('/status', controller.getOverview);

  router.get(
    '/vehiculos',
    requireRoles('CIUDADANO', 'OPERADOR'),
    validate({ query: vehiculosQuerySchema }),
    controller.listVehiculos,
  );

  router.get(
    '/reservas',
    requireRoles('CIUDADANO', 'OPERADOR'),
    controller.listReservas,
  );

  router.post(
    '/reservas',
    requireRoles('CIUDADANO', 'OPERADOR'),
    validate({ body: crearReservaBodySchema }),
    controller.createReserva,
  );

  router.post(
    '/reservas/:id/desbloquear',
    requireRoles('CIUDADANO', 'OPERADOR'),
    validate({ params: reservaParamsSchema, body: desbloquearReservaBodySchema }),
    controller.unlockReserva,
  );

  router.post(
    '/reservas/:id/finalizar',
    requireRoles('CIUDADANO', 'OPERADOR'),
    validate({ params: reservaParamsSchema }),
    controller.finishReserva,
  );

  router.post(
    '/reservas/:id/cancelar',
    requireRoles('CIUDADANO', 'OPERADOR'),
    validate({ params: reservaParamsSchema }),
    controller.cancelReserva,
  );

  router.get(
    '/reportes-danio',
    requireRoles('CIUDADANO', 'OPERADOR'),
    controller.listReportesDanio,
  );

  router.post(
    '/vehiculos/:id/reportes-danio',
    requireRoles('CIUDADANO', 'OPERADOR'),
    validate({ params: vehiculoParamsSchema, body: reporteDanioBodySchema }),
    controller.reportDamage,
  );

  router.post(
    '/vehiculos/:id/reparar',
    requireRoles('OPERADOR'),
    validate({ params: vehiculoParamsSchema }),
    controller.restoreVehicle,
  );

  return router;
}
