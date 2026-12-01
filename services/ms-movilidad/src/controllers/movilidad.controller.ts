import type { NextFunction, Request, Response } from 'express';
import type {
  EstadoVehiculoCompartido,
  TipoVehiculoCompartido,
} from '../entities/VehiculoCompartido.entity';
import type { MovilidadService } from '../services/movilidad.service';

export class MovilidadController {
  constructor(private readonly service: MovilidadService) {}

  getOverview = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.getOverview();
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  listVehiculos = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.listVehiculos({
        tipo: req.query.tipo as TipoVehiculoCompartido | undefined,
        estado: req.query.estado as EstadoVehiculoCompartido | undefined,
        zona: req.query.zona as string | undefined,
        soloDisponibles: req.query.soloDisponibles as unknown as boolean | undefined,
      });
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  listReservas = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.listReservas(
        req.user!.userId,
        req.user!.rol === 'OPERADOR',
      );
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  listReportesDanio = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.listReportesDanio();
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  createReserva = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.createReserva(req.body.vehiculoId, req.user!.userId);
      res.status(201).json(data);
    } catch (error) {
      next(error);
    }
  };

  unlockReserva = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.unlockReserva(
        req.params.id,
        req.user!.userId,
        req.user!.rol === 'OPERADOR',
        req.body?.forzarFalla,
      );
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  finishReserva = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.finishReserva(
        req.params.id,
        req.user!.userId,
        req.user!.rol === 'OPERADOR',
      );
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  cancelReserva = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.cancelReserva(
        req.params.id,
        req.user!.userId,
        req.user!.rol === 'OPERADOR',
      );
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  reportDamage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.reportDamage({
        vehiculoId: req.params.id,
        ciudadanoId: req.user!.userId,
        tipoDanio: req.body.tipoDanio,
        severidad: req.body.severidad,
        descripcion: req.body.descripcion,
      });
      res.status(201).json(data);
    } catch (error) {
      next(error);
    }
  };

  restoreVehicle = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.restoreVehicle(req.params.id, req.user!.userId);
      res.json(data);
    } catch (error) {
      next(error);
    }
  };
}
