import type { TelemetriaRepository } from '../repositories/telemetria.repository';

export class TelemetriaService {
  constructor(private readonly repository: TelemetriaRepository) {}

  async getOverview() {
    return {
      service: 'ms-telemetria',
      hu: 'HU-03',
      owner: 'I2',
      mvp: 'MVP 1',
      dbType: 'timescaledb',
      dbName: 'urbanflow_telemetria',
      description: 'Rastreo GPS en tiempo real (hypertable TimescaleDB), calculo de llegadas y deteccion de retraso > 5 min',
      ready: true,
      repositoryAvailable: Boolean(this.repository),
    };
  }
}
