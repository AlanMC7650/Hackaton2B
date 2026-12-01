import { AppDataSource } from '../config/data-source';
import { VehiculoCompartido } from '../entities/VehiculoCompartido.entity';

export class MovilidadRepository {
  private get repo() {
    return AppDataSource.getRepository(VehiculoCompartido);
  }

  async findRecent(limit = 50): Promise<VehiculoCompartido[]> {
    if (!AppDataSource.isInitialized) return [];
    return this.repo.find({
      order: { creadoEn: 'DESC' },
      take: limit,
    });
  }
}
