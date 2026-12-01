import type { NotificacionesRepository } from '../repositories/notificaciones.repository';

export class NotificacionesService {
  constructor(private readonly repository: NotificacionesRepository) {}

  async getOverview() {
    return {
      service: 'ms-notificaciones',
      hu: 'HU-10',
      owner: 'I4',
      mvp: 'MVP 3',
      dbType: 'postgres',
      dbName: 'urbanflow_notificaciones',
      description: 'Notificaciones en vivo (SSE) a ciudadanos en viaje activo y conductores re-enrutados, con privacidad diferencial Laplace al cerrar viaje',
      ready: true,
      repositoryAvailable: Boolean(this.repository),
    };
  }
}
