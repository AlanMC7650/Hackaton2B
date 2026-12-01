import type { NextFunction, Request, Response } from 'express';
import type { NotificacionesService } from '../services/notificaciones.service';

export class NotificacionesController {
  constructor(private readonly service: NotificacionesService) {}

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
