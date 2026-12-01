import type { NextFunction, Request, Response } from 'express';
import { NotFoundError } from '@urbanflow/shared';
import type { GpsSimulatorService } from '../services/gpsSimulator.service';
import type { NtcipSimulatorService } from '../services/ntcipSimulator.service';
import type { ScooterProviderService } from '../services/scooterProvider.service';

export class SimuladorController {
  constructor(
    private readonly gps: GpsSimulatorService,
    private readonly ntcip: NtcipSimulatorService,
    private readonly scooters: ScooterProviderService,
  ) {}

  getStatus = (_req: Request, res: Response): void => {
    res.json({
      flotaTotal: this.gps.getFleet().length,
      flota: this.gps.getFleet(),
      ultimosAcusesNtcip: this.ntcip.getRecentAcks().slice(0, 10),
    });
  };

  forceDelay = (req: Request, res: Response, next: NextFunction): void => {
    const { vehiculoId, retrasoMinutos } = req.body as {
      vehiculoId: string;
      retrasoMinutos: number;
    };
    const updated = this.gps.forceDelay(vehiculoId, retrasoMinutos);
    if (!updated) {
      next(new NotFoundError(`Vehiculo ${vehiculoId} no encontrado en el simulador`));
      return;
    }
    res.json({ message: 'Retraso forzado en simulador GPS', vehiculo: updated });
  };

  forceEmergency = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const event = await this.gps.publishEmergency(req.body);
      res.status(201).json({ message: 'Emergencia publicada en Kafka', event });
    } catch (error) {
      next(error);
    }
  };

  unlockScooter = (req: Request, res: Response): void => {
    const result = this.scooters.unlockRemote(req.body);
    res.status(result.ok ? 200 : 502).json(result);
  };
}
