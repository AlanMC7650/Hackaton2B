import type { AnaliticaRepository } from '../repositories/analitica.repository';

export class AnaliticaService {
  constructor(private readonly repository: AnaliticaRepository) {}

  async getOverview() {
    return {
      service: 'ms-analitica',
      hu: 'HU-11',
      owner: 'I5',
      mvp: 'MVP 3',
      dbType: 'timescaledb',
      dbName: 'urbanflow_analitica',
      description: 'KPIs de movilidad en tiempo real (flujo por corredor, puntualidad, CO2 evitado, ocupacion promedio) con agregaciones continuas',
      ready: true,
      repositoryAvailable: Boolean(this.repository),
    };
  }
}
