import type { NextFunction, Request, Response } from 'express';
import type { TelemetriaService } from '../services/telemetria.service';

export class TelemetriaController {
  constructor(private readonly service: TelemetriaService) {}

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
