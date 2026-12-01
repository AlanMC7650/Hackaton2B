import type { AuditoriaRepository } from '../repositories/auditoria.repository';

export class AuditoriaService {
  constructor(private readonly repository: AuditoriaRepository) {}

  async getOverview() {
    return {
      service: 'ms-auditoria',
      hu: 'HU-06',
      owner: 'I3',
      mvp: 'MVP 4',
      dbType: 'postgres',
      dbName: 'urbanflow_auditoria',
      description: 'Registro append-only con cadena de hashes verificable, idempotencia Kafka y exportacion CSV trimestral',
      ready: true,
      repositoryAvailable: Boolean(this.repository),
    };
  }
}
