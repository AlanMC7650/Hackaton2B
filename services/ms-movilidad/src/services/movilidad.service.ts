import type { MovilidadRepository } from '../repositories/movilidad.repository';

export class MovilidadService {
  constructor(private readonly repository: MovilidadRepository) {}

  async getOverview() {
    return {
      service: 'ms-movilidad',
      hu: 'HU-08',
      owner: 'I4',
      mvp: 'MVP 2',
      dbType: 'postgres',
      dbName: 'urbanflow_movilidad',
      description: 'Scooters y bicicletas compartidas: disponibilidad, reserva 10 min con bloqueo de fila, desbloqueo remoto y reportes de danio',
      ready: true,
      repositoryAvailable: Boolean(this.repository),
    };
  }
}
