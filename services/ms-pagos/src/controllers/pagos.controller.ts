import type { NextFunction, Request, Response } from 'express';
import type { PagosService } from '../services/pagos.service';

function json(action: (req: Request) => Promise<unknown>) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try { res.json(await action(req)); } catch (error) { next(error); }
  };
}

export class PagosController {
  constructor(private readonly service: PagosService) {}

  getOverview = json(() => this.service.getOverview());
  wallet = json((req) => this.service.wallet(req.user!.userId));
  recargar = json((req) => this.service.recargar(req.user!.userId, req.body));
  cobrar = json((req) => this.service.cobrar(req.user!.userId, req.body));
  tarifas = json(() => this.service.tarifas());
  historial = json(() => this.service.historial());
  cambiarTarifa = json((req) => this.service.cambiarTarifa(req.user!.userId, req.body));
}
