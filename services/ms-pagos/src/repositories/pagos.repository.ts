import { AppDataSource } from '../config/data-source';
import { Monedero } from '../entities/Monedero.entity';

export class PagosRepository {
  private get repo() {
    return AppDataSource.getRepository(Monedero);
  }

  async findRecent(limit = 50): Promise<Monedero[]> {
    if (!AppDataSource.isInitialized) return [];
    return this.repo.find({
      order: { creadoEn: 'DESC' },
      take: limit,
    });
  }
}
