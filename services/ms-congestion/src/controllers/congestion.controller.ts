import type { NextFunction, Request, Response } from 'express';
import type { CongestionService } from '../services/congestion.service';

export class CongestionController {
  constructor(private readonly service: CongestionService) {}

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
