import type { NextFunction, Request, Response } from 'express';
import type { PagosService } from '../services/pagos.service';

export class PagosController {
  constructor(private readonly service: PagosService) {}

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
