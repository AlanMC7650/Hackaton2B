import type { NextFunction, Request, Response } from 'express';
import type { AuditoriaService } from '../services/auditoria.service';

export class AuditoriaController {
  constructor(private readonly service: AuditoriaService) {}

  getOverview = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.getOverview();
      res.json(data);
    } catch (error) {
      next(error);
    }
  };
}
