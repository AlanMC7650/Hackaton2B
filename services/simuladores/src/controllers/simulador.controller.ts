import type { NextFunction, Request, Response } from 'express';
import {
  BadRequestError,
  CORREDORES,
  LINEAS,
  NotFoundError,
  PARADAS,
  SEMAFOROS,
} from '@urbanflow/shared';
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
    const flota = this.gps.getFleet().map((v) => ({
      vehiculoId: v.vehiculoId,
      tipo: v.tipo,
      linea: v.linea,
      corredorId: v.corredorId,
      lat: Number(v.lat.toFixed(6)),
      lng: Number(v.lng.toFixed(6)),
      velocidadKmh: v.velocidadKmh,
      retrasoSegundos: v.retrasoSegundos,
      retrasoObjetivoSegundos: v.retrasoObjetivoSegundos,
      ocupacionPorcentaje: v.ocupacionPorcentaje,
    }));
    res.json({
      service: 'simuladores',
      hu: 'HU-02',
      gps: this.gps.getEstado(),
      flotaTotal: flota.length,
      flota,
      ultimosAcusesNtcip: this.ntcip.getRecentAcks().slice(0, 10),
      registroNtcip: this.ntcip.getRegistro().slice(0, 20),
    });
  };

  getCatalogo = (_req: Request, res: Response): void => {
    res.json({ paradas: PARADAS, corredores: CORREDORES, lineas: LINEAS, semaforos: SEMAFOROS });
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
    res.json({
      message: `${vehiculoId} se frena hasta acumular ${retrasoMinutos} min de retraso`,
      vehiculo: updated,
    });
  };

  resetDelays = (_req: Request, res: Response): void => {
    this.gps.resetDelays();
    res.json({ message: 'Flota devuelta a su horario y hora pico desactivada' });
  };

  setHoraPico = (req: Request, res: Response, next: NextFunction): void => {
    const { corredorId, activo } = req.body as { corredorId: string; activo: boolean };
    try {
      const activos = this.gps.setHoraPico(corredorId, activo);
      res.json({
        message: activo
          ? `Hora pico activada en ${corredorId}`
          : `Hora pico desactivada en ${corredorId}`,
        corredoresHoraPico: activos,
      });
    } catch (error) {
      next(new BadRequestError((error as Error).message));
    }
  };

  forceEmergency = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.gps.publishEmergency(req.body);
      res.status(201).json({ message: 'Emergencia publicada en Kafka', event });
    } catch (error) {
      next(error);
    }
  };

  getSemaforos = (_req: Request, res: Response): void => {
    res.json(this.ntcip.getEstados());
  };

  listProviderVehicles = (req: Request, res: Response): void => {
    res.json(this.scooters.listarVehiculos(req.params.proveedor));
  };

  unlockScooter = (req: Request, res: Response): void => {
    const body = req.body as {
      vehiculoId: string;
      proveedor?: string;
      ciudadanoId?: string;
      forzarFalla?: boolean;
    };
    const result = this.scooters.unlockRemote({
      ...body,
      proveedor: req.params.proveedor ?? body.proveedor ?? 'desconocido',
    });
    res.status(result.ok ? 200 : 502).json(result);
  };
}
