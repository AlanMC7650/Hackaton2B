import type { NextFunction, Request, Response } from 'express';
import type { EstadoComando, PrioridadComando } from '../entities/ComandoSemaforo.entity';
import type { ModoPrioridadSemaforo } from '../entities/Semaforo.entity';
import type { SemaforosService } from '../services/semaforos.service';

export class SemaforosController {
  constructor(private readonly service: SemaforosService) {}

  getOverview = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.getOverview();
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  listSemaforos = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.listSemaforos({
        corredorId: req.query.corredorId as string | undefined,
        modoPrioridad: req.query.modoPrioridad as ModoPrioridadSemaforo | undefined,
      });
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  listComandos = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.listComandos({
        corredorId: req.query.corredorId as string | undefined,
        semaforoId: req.query.semaforoId as string | undefined,
        prioridad: req.query.prioridad as PrioridadComando | undefined,
        estado: req.query.estado as EstadoComando | undefined,
        limit: Number(req.query.limit ?? 30),
      });
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  dispatchManualCommand = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.service.dispatchManualCommand({
        ...req.body,
        actorId: req.user?.userId,
      });
      res.status(201).json({
        message: `Se despacharon ${result.enviados.length} comando(s) NTCIP`,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  };

  normalizarSemaforo = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.service.normalizarSemaforo(req.params.id);
      res.json(result);
    } catch (error) {
      next(error);
    }
  };
}
