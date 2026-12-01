import type { PagosRepository } from '../repositories/pagos.repository';

export class PagosService {
  constructor(private readonly repository: PagosRepository) {}

  async getOverview() {
    return {
      service: 'ms-pagos',
      hu: 'HU-05',
      owner: 'I3',
      mvp: 'MVP 1',
      dbType: 'postgres',
      dbName: 'urbanflow_pagos',
      description: 'Monedero ciudadano, medios NFC/APP/QR, tarifa por combinacion con transbordo 60 min y versionado de tarifas',
      ready: true,
      repositoryAvailable: Boolean(this.repository),
    };
  }
}
