import type { NextFunction, Request, Response } from 'express';
import type { MovilidadService } from '../services/movilidad.service';

export class MovilidadController {
  constructor(private readonly service: MovilidadService) {}

  private resolveUserId(req: Request, bodyUserId?: string): string {
    const authUser = (req as Request & { auth?: { userId?: string } }).auth?.userId;
    return bodyUserId ?? authUser ?? 'ciudadano-demo-01';
  }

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

  listarVehiculos = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.listarVehiculos({
        tipo: req.query.tipo as 'SCOOTER' | 'BICICLETA' | undefined,
        estado: req.query.estado as 'DISPONIBLE' | 'RESERVADO' | 'EN_USO' | 'DANADO' | undefined,
        zona: req.query.zona as string | undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      });
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  reservar = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const ciudadanoId = this.resolveUserId(req, req.body?.ciudadanoId);
      const minutosReserva = Number(req.body?.minutosReserva ?? 10);
      const data = await this.service.reservarVehiculo(req.params.id, ciudadanoId, minutosReserva);
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  desbloquear = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const ciudadanoId = this.resolveUserId(req, req.body?.ciudadanoId);
      const forzarFalla = Boolean(req.body?.forzarFalla);
      const data = await this.service.desbloquearVehiculo(
        req.params.id,
        ciudadanoId,
        forzarFalla,
      );
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  finalizar = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const ciudadanoId = this.resolveUserId(req, req.body?.ciudadanoId);
      const data = await this.service.finalizarViaje(
        req.params.id,
        ciudadanoId,
        req.body?.zonaDestino,
      );
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  reportarDanio = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const ciudadanoId = this.resolveUserId(req, req.body?.ciudadanoId);
      const data = await this.service.reportarDanio(
        req.params.id,
        ciudadanoId,
        req.body?.categoria ?? 'OTRO',
        req.body?.descripcion,
      );
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  reparar = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.repararVehiculo(req.params.id);
      res.json(data);
    } catch (error) {
      next(error);
    }
  };
}
