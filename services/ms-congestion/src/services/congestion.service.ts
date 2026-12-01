import type { CongestionRepository } from '../repositories/congestion.repository';

export class CongestionService {
  constructor(private readonly repository: CongestionRepository) {}

  async getOverview() {
    return {
      service: 'ms-congestion',
      hu: 'HU-09',
      owner: 'I5',
      mvp: 'MVP 3',
      dbType: 'timescaledb',
      dbName: 'urbanflow_congestion',
      description: 'Prediccion de congestion a 30 min combinando historicos de MinIO y velocidad real, con re-enrutamiento < 10s',
      ready: true,
      repositoryAvailable: Boolean(this.repository),
    };
  }
}
