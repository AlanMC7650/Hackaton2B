import type { NextFunction, Request, Response } from 'express';
import type { RutasService } from '../services/rutas.service';

export class RutasController {
  constructor(private readonly service: RutasService) {}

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
