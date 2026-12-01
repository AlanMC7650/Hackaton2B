import { AppDataSource } from '../config/data-source';
import { MetricaMovilidad } from '../entities/MetricaMovilidad.entity';

export class AnaliticaRepository {
  private get repo() {
    return AppDataSource.getRepository(MetricaMovilidad);
  }

  async findRecent(limit = 50): Promise<MetricaMovilidad[]> {
    if (!AppDataSource.isInitialized) return [];
    return this.repo.find({
      order: { creadoEn: 'DESC' },
      take: limit,
    });
  }
}
