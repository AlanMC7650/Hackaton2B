import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { VehiculoPosicionEvent } from '@urbanflow/shared';
import type { TelemetriaService } from '../services/telemetria.service';

export class TelemetriaController {
  constructor(private readonly service: TelemetriaService) {}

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

  listVehicles = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { tipo, corredorId, soloRetrasados } = req.query as {
        tipo?: 'BUS' | 'METRO';
        corredorId?: string;
        soloRetrasados?: boolean;
      };
      const vehiculos = await this.service.listVehicles({
        tipo,
        corredorId,
        soloRetrasados,
      });
      res.json({
        actualizadoEn: new Date().toISOString(),
        total: vehiculos.length,
        vehiculos,
      });
    } catch (error) {
      next(error);
    }
  };

  listStops = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const paradas = await this.service.getStopsSummary();
      res.json({ total: paradas.length, paradas });
    } catch (error) {
      next(error);
    }
  };

  getArrivalsByStop = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { paradaId } = req.params as { paradaId: string };
      res.json(await this.service.getArrivalsByStop(paradaId));
    } catch (error) {
      next(error);
    }
  };

  getLiveArrivalsSummary = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      res.json(await this.service.getLiveArrivalsSummaryForRouting());
    } catch (error) {
      next(error);
    }
  };

  listDelayAlerts = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const alertas = await this.service.listDelayAlerts();
      res.json({ total: alertas.length, alertas });
    } catch (error) {
      next(error);
    }
  };

  getCompactionInfo = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      res.json(await this.service.getCompactionInfo());
    } catch (error) {
      next(error);
    }
  };

  ingestManualPosition = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const event: VehiculoPosicionEvent = {
        eventId: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        source: 'manual-api',
        ...req.body,
      };
      const result = await this.service.processPositionEvent(event);
      res.status(201).json({ message: 'Posicion procesada', ...result });
    } catch (error) {
      next(error);
    }
  };
}
