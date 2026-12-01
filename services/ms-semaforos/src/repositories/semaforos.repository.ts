import { LessThan, Repository } from 'typeorm';
import { AppDataSource } from '../config/data-source';
import {
  ComandoSemaforo,
  type EstadoComando,
  type PrioridadComando,
} from '../entities/ComandoSemaforo.entity';
import {
  Semaforo,
  type FaseSemaforo,
  type ModoPrioridadSemaforo,
} from '../entities/Semaforo.entity';

export interface SemaforosFilter {
  corredorId?: string;
  modoPrioridad?: ModoPrioridadSemaforo;
}

export interface ComandosFilter {
  corredorId?: string;
  semaforoId?: string;
  prioridad?: PrioridadComando;
  estado?: EstadoComando;
  limit: number;
}

export class SemaforosRepository {
  private get semaforoRepo(): Repository<Semaforo> {
    return AppDataSource.getRepository(Semaforo);
  }

  private get comandoRepo(): Repository<ComandoSemaforo> {
    return AppDataSource.getRepository(ComandoSemaforo);
  }

  async expireOutdatedPriorities(now = new Date()): Promise<void> {
    await this.semaforoRepo
      .createQueryBuilder()
      .update(Semaforo)
      .set({
        modoPrioridad: 'NORMAL',
        prioridadHasta: null,
        faseActual: 'ROJO',
      })
      .where('modo_prioridad != :normal', { normal: 'NORMAL' })
      .andWhere('prioridad_hasta IS NOT NULL')
      .andWhere('prioridad_hasta <= :now', { now })
      .execute();
  }

  async markTimedOutCommands(timeoutMs: number): Promise<number> {
    const cutoff = new Date(Date.now() - timeoutMs);
    const result = await this.comandoRepo
      .createQueryBuilder()
      .update(ComandoSemaforo)
      .set({
        estado: 'FALLIDO',
        motivoAcuse: `Timeout: sin acuse NTCIP en ${timeoutMs} ms`,
      })
      .where('estado = :estado', { estado: 'ENVIADO' })
      .andWhere('enviado_en <= :cutoff', { cutoff })
      .execute();
    return result.affected ?? 0;
  }

  async findSemaforos(filter: SemaforosFilter = {}): Promise<Semaforo[]> {
    const qb = this.semaforoRepo.createQueryBuilder('s').orderBy('s.id', 'ASC');
    if (filter.corredorId) {
      qb.andWhere('s.corredor_id = :corredorId', { corredorId: filter.corredorId });
    }
    if (filter.modoPrioridad) {
      qb.andWhere('s.modo_prioridad = :modoPrioridad', {
        modoPrioridad: filter.modoPrioridad,
      });
    }
    return qb.getMany();
  }

  async findSemaforoById(id: string): Promise<Semaforo | null> {
    return this.semaforoRepo.findOne({ where: { id } });
  }

  async findSemaforosByCorredor(corredorId: string, paradaId?: string): Promise<Semaforo[]> {
    const allInCorridor = await this.semaforoRepo.find({
      where: { corredorId },
      order: { id: 'ASC' },
    });
    if (!paradaId) return allInCorridor;

    const exact = allInCorridor.filter((s) => s.paradaId === paradaId);
    const others = allInCorridor.filter((s) => s.paradaId !== paradaId);
    return [...exact, ...others];
  }

  async updateSemaforoState(
    id: string,
    patch: Partial<{
      faseActual: FaseSemaforo;
      modoPrioridad: ModoPrioridadSemaforo;
      prioridadHasta: Date | null;
      ultimoComandoId: string | null;
    }>,
  ): Promise<Semaforo | null> {
    await this.semaforoRepo.update({ id }, patch);
    return this.findSemaforoById(id);
  }

  async createComando(data: Partial<ComandoSemaforo>): Promise<ComandoSemaforo> {
    const entity = this.comandoRepo.create(data);
    return this.comandoRepo.save(entity);
  }

  async findComandoByIdOrShortCode(comandoId: string): Promise<ComandoSemaforo | null> {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(comandoId);
    if (isUuid) {
      return this.comandoRepo.findOne({ where: { id: comandoId } });
    }
    return this.comandoRepo.findOne({ where: { codigoCorto: comandoId } });
  }

  async markComandoAsFailedIfPending(id: string, motivo: string): Promise<boolean> {
    const result = await this.comandoRepo
      .createQueryBuilder()
      .update(ComandoSemaforo)
      .set({ estado: 'FALLIDO', motivoAcuse: motivo })
      .where('id = :id', { id })
      .andWhere('estado = :estado', { estado: 'ENVIADO' })
      .execute();
    return (result.affected ?? 0) > 0;
  }

  async recordAcuse(
    id: string,
    data: {
      estado: 'ACEPTADO' | 'RECHAZADO';
      motivoAcuse: string | null;
      bytesRecibidos: number;
      acuseRecibidoEn: Date;
    },
  ): Promise<ComandoSemaforo | null> {
    await this.comandoRepo.update({ id }, data);
    return this.comandoRepo.findOne({ where: { id } });
  }

  async findRecentComandos(filter: ComandosFilter): Promise<ComandoSemaforo[]> {
    const qb = this.comandoRepo
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.semaforo', 's')
      .orderBy('c.enviadoEn', 'DESC')
      .take(filter.limit);

    if (filter.corredorId) {
      qb.andWhere('c.corredor_id = :corredorId', { corredorId: filter.corredorId });
    }
    if (filter.semaforoId) {
      qb.andWhere('c.semaforo_id = :semaforoId', { semaforoId: filter.semaforoId });
    }
    if (filter.prioridad) {
      qb.andWhere('c.prioridad = :prioridad', { prioridad: filter.prioridad });
    }
    if (filter.estado) {
      qb.andWhere('c.estado = :estado', { estado: filter.estado });
    }

    return qb.getMany();
  }

  async countComandosByEstado(): Promise<Record<EstadoComando, number>> {
    const rows = await this.comandoRepo
      .createQueryBuilder('c')
      .select('c.estado', 'estado')
      .addSelect('COUNT(*)::int', 'total')
      .groupBy('c.estado')
      .getRawMany<{ estado: EstadoComando; total: number }>();

    const summary: Record<EstadoComando, number> = {
      ENVIADO: 0,
      ACEPTADO: 0,
      RECHAZADO: 0,
      FALLIDO: 0,
    };
    for (const row of rows) {
      summary[row.estado] = Number(row.total);
    }
    return summary;
  }

  async findPendingBefore(cutoff: Date): Promise<ComandoSemaforo[]> {
    return this.comandoRepo.find({
      where: {
        estado: 'ENVIADO',
        enviadoEn: LessThan(cutoff),
      },
    });
  }
}
