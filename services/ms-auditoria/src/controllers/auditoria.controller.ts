import type { NextFunction, Request, Response } from 'express';
import { auditoriaQuerySchema } from '../schemas/auditoria.schema';
import type { AuditoriaService } from '../services/auditoria.service';

export class AuditoriaController {
  constructor(private readonly service: AuditoriaService) {}

  getOverview = async (_req: Request, res: Response, next: NextFunction) => {
    try { res.json(await this.service.getOverview()); } catch (error) { next(error); }
  };

  buscar = async (req: Request, res: Response, next: NextFunction) => {
    try { res.json(await this.service.buscar(auditoriaQuerySchema.parse(req.query))); } catch (error) { next(error); }
  };

  verificar = async (_req: Request, res: Response, next: NextFunction) => {
    try { res.json(await this.service.verificar()); } catch (error) { next(error); }
  };

  exportar = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const csv = await this.service.exportar(auditoriaQuerySchema.parse(req.query));
      res.attachment('urbanflow-auditoria.csv').type('text/csv').send(csv);
    } catch (error) { next(error); }
  };
}
