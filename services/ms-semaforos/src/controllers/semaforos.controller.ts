import type { NextFunction, Request, Response } from 'express';
import type { SemaforosService } from '../services/semaforos.service';

export class SemaforosController {
  constructor(private readonly service: SemaforosService) {}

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
