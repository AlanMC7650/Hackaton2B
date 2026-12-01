import type { RutasRepository } from '../repositories/rutas.repository';

export class RutasService {
  constructor(private readonly repository: RutasRepository) {}

  async getOverview() {
    return {
      service: 'ms-rutas',
      hu: 'HU-04',
      owner: 'I2',
      mvp: 'MVP 1',
      dbType: 'neo4j',
      dbName: 'neo4j',
      description: 'Planificacion de rutas multimodales (bus, metro, scooter, caminata) con tiempo, costo y CO2 sobre Neo4j',
      ready: true,
      repositoryAvailable: Boolean(this.repository),
    };
  }
}
