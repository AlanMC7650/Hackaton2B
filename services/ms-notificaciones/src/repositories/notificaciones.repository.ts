import { AppDataSource } from '../config/data-source';
import { ViajeActivo } from '../entities/ViajeActivo.entity';

export class NotificacionesRepository {
  private get repo() {
    return AppDataSource.getRepository(ViajeActivo);
  }

  async findRecent(limit = 50): Promise<ViajeActivo[]> {
    if (!AppDataSource.isInitialized) return [];
    return this.repo.find({
      order: { creadoEn: 'DESC' },
      take: limit,
    });
  }
}
