import { Router } from 'express';
import { validate } from '@urbanflow/shared';
import type { AuditoriaController } from '../controllers/auditoria.controller';
import { auditoriaQuerySchema } from '../schemas/auditoria.schema';

export function createAuditoriaRouter(controller: AuditoriaController): Router {
  const router = Router();

  router.get('/status', validate({ query: auditoriaQuerySchema }), controller.getOverview);

  return router;
}
