import { AppDataSource } from '../config/data-source';
import { ComandoSemaforo } from '../entities/ComandoSemaforo.entity';

export class SemaforosRepository {
  private get repo() {
    return AppDataSource.getRepository(ComandoSemaforo);
  }

  async findRecent(limit = 50): Promise<ComandoSemaforo[]> {
    if (!AppDataSource.isInitialized) return [];
    return this.repo.find({
      order: { creadoEn: 'DESC' },
      take: limit,
    });
  }
}
