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
      res.json(await this.service.getOverview());
    } catch (error) {
      next(error);
    }
  };

  listParadas = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { zona } = req.query as { zona?: string };
      const paradas = await this.service.listParadas(zona);
      res.json({ total: paradas.length, paradas });
    } catch (error) {
      next(error);
    }
  };

  planificarGet = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { origen, destino } = req.query as {
        origen: string;
        destino: string;
      };
      res.json(await this.service.planificarRuta(origen, destino));
    } catch (error) {
      next(error);
    }
  };

  planificarPost = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { origen, destino } = req.body as {
        origen: string;
        destino: string;
      };
      res.json(await this.service.planificarRuta(origen, destino));
    } catch (error) {
      next(error);
    }
  };

  reseed = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.service.reseed();
      res.json({ message: 'Semilla Neo4j ejecutada de forma idempotente', ...result });
    } catch (error) {
      next(error);
    }
  };
}
