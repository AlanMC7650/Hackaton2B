import type { NextFunction, Request, Response } from 'express';
import type { NotificacionesService } from '../services/notificaciones.service';

export class NotificacionesController {
  constructor(private readonly service: NotificacionesService) {}

  getOverview = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.getOverview();
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  streamEvents = (req: Request, res: Response): void => {
    this.service.registerSseClient(req.user!.userId, res);
  };

  getActiveTrip = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.getActiveTrip(req.user!.userId);
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  startTrip = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.startTrip({
        ciudadanoId: req.user!.userId,
        rolUsuario: req.user!.rol,
        linea: req.body.linea,
        corredorId: req.body.corredorId,
        zonaOrigen: req.body.zonaOrigen,
        vehiculoId: req.body.vehiculoId,
        lat: req.body.lat,
        lng: req.body.lng,
      });
      res.status(201).json(data);
    } catch (error) {
      next(error);
    }
  };

  recordLocation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.recordLocation({
        viajeId: req.params.id,
        ciudadanoId: req.user!.userId,
        lat: req.body.lat,
        lng: req.body.lng,
        zona: req.body.zona,
      });
      res.status(201).json(data);
    } catch (error) {
      next(error);
    }
  };

  finishTrip = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.finishTrip(req.params.id, req.user!.userId);
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  listNotificaciones = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.listNotificaciones(
        req.user!.userId,
        Number(req.query.limit ?? 40),
      );
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  markAsRead = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.markAsRead(req.params.id, req.user!.userId);
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  listAnonymizedZones = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.listAnonymizedZones();
      res.json(data);
    } catch (error) {
      next(error);
    }
  };

  simulateKafkaAlert = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.publishSimulatedAlertToKafka({
        ...req.body,
        actorId: req.user!.userId,
      });
      res.status(201).json(data);
    } catch (error) {
      next(error);
    }
  };
}
