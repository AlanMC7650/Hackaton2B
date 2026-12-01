import type { SemaforosRepository } from '../repositories/semaforos.repository';

export class SemaforosService {
  constructor(private readonly repository: SemaforosRepository) {}

  async getOverview() {
    return {
      service: 'ms-semaforos',
      hu: 'HU-07',
      owner: 'I4',
      mvp: 'MVP 2',
      dbType: 'postgres',
      dbName: 'urbanflow_semaforos',
      description: 'Prioridad semaforica (emergencia > bus retrasado), protocolo NTCIP <= 256 bytes y registro de acuses (timeout 3s)',
      ready: true,
      repositoryAvailable: Boolean(this.repository),
    };
  }
}
