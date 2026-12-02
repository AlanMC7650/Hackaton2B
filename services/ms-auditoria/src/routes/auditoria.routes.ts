import { Router } from 'express';
import { requireRoles } from '@urbanflow/shared';
import type { AuditoriaController } from '../controllers/auditoria.controller';

export function createAuditoriaRouter(controller: AuditoriaController): Router {
  const router = Router();
  const auditor = requireRoles('AUDITOR');
  router.get('/status', controller.getOverview);
  router.get('/registros', auditor, controller.buscar);
  router.get('/integridad', auditor, controller.verificar);
  router.get('/exportar', auditor, controller.exportar);
  return router;
}
