import type { NextFunction, Request, Response } from 'express';
import type { MovilidadService } from '../services/movilidad.service';

export class MovilidadController {
  constructor(private readonly service: MovilidadService) {}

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
