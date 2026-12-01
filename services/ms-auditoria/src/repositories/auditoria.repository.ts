import { AppDataSource } from '../config/data-source';
import { RegistroAuditoria } from '../entities/RegistroAuditoria.entity';

export class AuditoriaRepository {
  private get repo() {
    return AppDataSource.getRepository(RegistroAuditoria);
  }

  async findRecent(limit = 50): Promise<RegistroAuditoria[]> {
    if (!AppDataSource.isInitialized) return [];
    return this.repo.find({
      order: { creadoEn: 'DESC' },
      take: limit,
    });
  }
}
