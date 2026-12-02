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
      res.json(await this.service.getOverview());
    } catch (error) {
      next(error);
    }
  };

  getKpis = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { granularity } = req.query as { granularity?: 'minuto' | 'hora' };
      res.json(await this.service.getDashboardKpis(granularity ?? 'minuto'));
    } catch (error) {
      next(error);
    }
  };

  getSeries = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { granularity, corredorId, limit } = req.query as {
        granularity?: 'minuto' | 'hora';
        corredorId?: string;
        limit?: number;
      };
      res.json(
        await this.service.getSeries(
          granularity ?? 'minuto',
          corredorId,
          limit ?? 30,
        ),
      );
    } catch (error) {
      next(error);
    }
  };
}
