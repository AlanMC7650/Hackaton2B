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
      res.json(await this.service.getOverview());
    } catch (error) {
      next(error);
    }
  };

  listPredictions = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { limit, corredorId } = req.query as {
        limit?: number;
        corredorId?: string;
      };
      res.json(await this.service.listPredictions(limit, corredorId));
    } catch (error) {
      next(error);
    }
  };

  listReroutes = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { limit, corredorId } = req.query as {
        limit?: number;
        corredorId?: string;
      };
      res.json(await this.service.listReroutes(limit, corredorId));
    } catch (error) {
      next(error);
    }
  };

  getHistoricals = (_req: Request, res: Response): void => {
    res.json(this.service.getHistoricalDataset());
  };

  triggerPrediction = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.service.runPredictionCycle();
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  };

  triggerManualReroute = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { vehiculoId, linea, corredorId, conductorId, motivo } = req.body as {
        vehiculoId: string;
        linea: string;
        corredorId: string;
        conductorId?: string;
        motivo: string;
      };
      const actor = req.user ? `${req.user.rol}:${req.user.userId}` : 'operador-demo';
      const reenrutamiento = await this.service.executeReroute({
        vehiculoId,
        linea,
        conductorId,
        corredorOrigenId: corredorId,
        motivo,
        detectadoEn: new Date().toISOString(),
        actor,
      });
      res.status(201).json({
        message: 'Re-enrutamiento ejecutado y publicado en Kafka',
        cumpleSla10s: reenrutamiento.latenciaMs < 10_000,
        reenrutamiento,
      });
    } catch (error) {
      next(error);
    }
  };
}
