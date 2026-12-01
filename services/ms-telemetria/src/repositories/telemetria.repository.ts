import { AppDataSource } from '../config/data-source';
import { PosicionVehiculo } from '../entities/PosicionVehiculo.entity';

export class TelemetriaRepository {
  private get repo() {
    return AppDataSource.getRepository(PosicionVehiculo);
  }

  async findRecent(limit = 50): Promise<PosicionVehiculo[]> {
    if (!AppDataSource.isInitialized) return [];
    return this.repo.find({
      order: { creadoEn: 'DESC' },
      take: limit,
    });
  }
}
