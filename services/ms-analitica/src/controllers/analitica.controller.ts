import type { NextFunction, Request, Response } from 'express';
import type { AnaliticaService } from '../services/analitica.service';

export class AnaliticaController {
  constructor(private readonly service: AnaliticaService) {}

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
