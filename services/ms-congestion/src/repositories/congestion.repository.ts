import { AppDataSource } from '../config/data-source';
import { PrediccionCongestion } from '../entities/PrediccionCongestion.entity';

export class CongestionRepository {
  private get repo() {
    return AppDataSource.getRepository(PrediccionCongestion);
  }

  async findRecent(limit = 50): Promise<PrediccionCongestion[]> {
    if (!AppDataSource.isInitialized) return [];
    return this.repo.find({
      order: { creadoEn: 'DESC' },
      take: limit,
    });
  }
}
