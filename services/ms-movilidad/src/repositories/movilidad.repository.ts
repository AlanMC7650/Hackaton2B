import { In, LessThanOrEqual, Repository } from 'typeorm';
import { ConflictError, ForbiddenError, NotFoundError } from '@urbanflow/shared';
import { AppDataSource } from '../config/data-source';
import {
  ReporteDanio,
  type SeveridadDanio,
  type TipoDanio,
} from '../entities/ReporteDanio.entity';
import { ReservaVehiculo } from '../entities/ReservaVehiculo.entity';
import {
  VehiculoCompartido,
  type EstadoVehiculoCompartido,
  type TipoVehiculoCompartido,
} from '../entities/VehiculoCompartido.entity';

export interface VehiculosFilter {
  tipo?: TipoVehiculoCompartido;
  estado?: EstadoVehiculoCompartido;
  zona?: string;
  soloDisponibles?: boolean;
}

export class MovilidadRepository {
  private get vehiculoRepo(): Repository<VehiculoCompartido> {
    return AppDataSource.getRepository(VehiculoCompartido);
  }

  private get reservaRepo(): Repository<ReservaVehiculo> {
    return AppDataSource.getRepository(ReservaVehiculo);
  }

  private get reporteRepo(): Repository<ReporteDanio> {
    return AppDataSource.getRepository(ReporteDanio);
  }

  async expireStaleReservations(now = new Date()): Promise<number> {
    return AppDataSource.transaction(async (manager) => {
      const expired = await manager.find(ReservaVehiculo, {
        where: {
          estado: 'ACTIVA',
          expiraEn: LessThanOrEqual(now),
        },
      });

      if (expired.length === 0) return 0;

      const reservaIds = expired.map((r) => r.id);
      const vehiculoIds = [...new Set(expired.map((r) => r.vehiculoId))];

      await manager.update(ReservaVehiculo, { id: In(reservaIds) }, { estado: 'EXPIRADA' });
      await manager
        .createQueryBuilder()
        .update(VehiculoCompartido)
        .set({ estado: 'DISPONIBLE' })
        .where('id IN (:...ids)', { ids: vehiculoIds })
        .andWhere('estado = :estado', { estado: 'RESERVADO' })
        .execute();

      return expired.length;
    });
  }

  async findVehiculos(filter: VehiculosFilter = {}): Promise<VehiculoCompartido[]> {
    const qb = this.vehiculoRepo.createQueryBuilder('v').orderBy('v.id', 'ASC');
    if (filter.tipo) {
      qb.andWhere('v.tipo = :tipo', { tipo: filter.tipo });
    }
    if (filter.zona) {
      qb.andWhere('LOWER(v.zona) = LOWER(:zona)', { zona: filter.zona });
    }
    if (filter.soloDisponibles) {
      qb.andWhere('v.estado = :disp', { disp: 'DISPONIBLE' });
    } else if (filter.estado) {
      qb.andWhere('v.estado = :estado', { estado: filter.estado });
    }
    return qb.getMany();
  }

  async findVehiculoById(id: string): Promise<VehiculoCompartido | null> {
    return this.vehiculoRepo.findOne({ where: { id } });
  }

  async findReservasByUser(ciudadanoId?: string): Promise<ReservaVehiculo[]> {
    const qb = this.reservaRepo
      .createQueryBuilder('r')
      .leftJoinAndSelect('r.vehiculo', 'v')
      .orderBy('r.creadoEn', 'DESC')
      .take(40);
    if (ciudadanoId) {
      qb.where('r.ciudadano_id = :ciudadanoId', { ciudadanoId });
    }
    return qb.getMany();
  }

  async findReservaById(id: string): Promise<ReservaVehiculo | null> {
    return this.reservaRepo.findOne({
      where: { id },
      relations: { vehiculo: true },
    });
  }

  async findReportesDanio(limit = 30): Promise<ReporteDanio[]> {
    return this.reporteRepo.find({
      relations: { vehiculo: true },
      order: { creadoEn: 'DESC' },
      take: limit,
    });
  }

  /**
   * Reserva con bloqueo pesimista de fila (SELECT ... FOR UPDATE) en PostgreSQL
   * para evitar doble reserva concurrente y asegurar vigencia exacta de 10 min.
   */
  async reserveVehicleWithRowLock(
    vehiculoId: string,
    ciudadanoId: string,
    ttlMinutes: number,
  ): Promise<{ reserva: ReservaVehiculo; vehiculo: VehiculoCompartido }> {
    return AppDataSource.transaction(async (manager) => {
      const vehiculo = await manager
        .createQueryBuilder(VehiculoCompartido, 'v')
        .setLock('pessimistic_write')
        .where('v.id = :id', { id: vehiculoId })
        .getOne();

      if (!vehiculo) {
        throw new NotFoundError(`Vehiculo compartido ${vehiculoId} no encontrado`);
      }

      const now = new Date();
      // Si existia una reserva vencida para este vehiculo, expirarla dentro del mismo lock
      if (vehiculo.estado === 'RESERVADO') {
        const activeExpired = await manager.find(ReservaVehiculo, {
          where: {
            vehiculoId,
            estado: 'ACTIVA',
            expiraEn: LessThanOrEqual(now),
          },
        });
        if (activeExpired.length > 0) {
          await manager.update(
            ReservaVehiculo,
            { id: In(activeExpired.map((r) => r.id)) },
            { estado: 'EXPIRADA' },
          );
          vehiculo.estado = 'DISPONIBLE';
        }
      }

      if (vehiculo.estado !== 'DISPONIBLE') {
        throw new ConflictError(
          `El vehiculo ${vehiculoId} no esta disponible (estado actual: ${vehiculo.estado})`,
          { vehiculoId, estadoActual: vehiculo.estado },
        );
      }

      vehiculo.estado = 'RESERVADO';
      await manager.save(VehiculoCompartido, vehiculo);

      const expiraEn = new Date(now.getTime() + ttlMinutes * 60 * 1000);
      const reserva = manager.create(ReservaVehiculo, {
        vehiculoId: vehiculo.id,
        ciudadanoId,
        estado: 'ACTIVA',
        expiraEn,
      });
      const savedReserva = await manager.save(ReservaVehiculo, reserva);
      savedReserva.vehiculo = vehiculo;

      return { reserva: savedReserva, vehiculo };
    });
  }

  async validateReservaForUnlock(
    reservaId: string,
    actorId: string,
    isOperador: boolean,
  ): Promise<{ reserva: ReservaVehiculo; vehiculo: VehiculoCompartido }> {
    return AppDataSource.transaction(async (manager) => {
      const reserva = await manager
        .createQueryBuilder(ReservaVehiculo, 'r')
        .setLock('pessimistic_write')
        .where('r.id = :id', { id: reservaId })
        .getOne();

      if (!reserva) {
        throw new NotFoundError(`Reserva ${reservaId} no encontrada`);
      }

      if (!isOperador && reserva.ciudadanoId !== actorId) {
        throw new ForbiddenError('No puedes operar sobre la reserva de otro ciudadano');
      }

      const vehiculo = await manager
        .createQueryBuilder(VehiculoCompartido, 'v')
        .setLock('pessimistic_write')
        .where('v.id = :id', { id: reserva.vehiculoId })
        .getOne();

      if (!vehiculo) {
        throw new NotFoundError(`Vehiculo ${reserva.vehiculoId} no encontrado`);
      }

      const now = new Date();
      if (reserva.estado === 'ACTIVA' && reserva.expiraEn.getTime() <= now.getTime()) {
        reserva.estado = 'EXPIRADA';
        await manager.save(ReservaVehiculo, reserva);
        if (vehiculo.estado === 'RESERVADO') {
          vehiculo.estado = 'DISPONIBLE';
          await manager.save(VehiculoCompartido, vehiculo);
        }
        throw new ConflictError('La reserva expiro (vigencia de 10 minutos vencida)', {
          reservaId,
          expiraEn: reserva.expiraEn.toISOString(),
        });
      }

      if (reserva.estado !== 'ACTIVA') {
        throw new ConflictError(
          `Solo se puede desbloquear una reserva ACTIVA (estado actual: ${reserva.estado})`,
          { reservaId, estadoActual: reserva.estado },
        );
      }

      if (vehiculo.estado === 'DANADO') {
        throw new ConflictError(`El vehiculo ${vehiculo.id} esta reportado como DANADO`);
      }

      reserva.vehiculo = vehiculo;
      return { reserva, vehiculo };
    });
  }

  async markReservaUnlocked(
    reservaId: string,
    codigoProveedor: string,
  ): Promise<{ reserva: ReservaVehiculo; vehiculo: VehiculoCompartido }> {
    return AppDataSource.transaction(async (manager) => {
      const reserva = await manager
        .createQueryBuilder(ReservaVehiculo, 'r')
        .setLock('pessimistic_write')
        .where('r.id = :id', { id: reservaId })
        .getOne();

      if (!reserva || reserva.estado !== 'ACTIVA') {
        throw new ConflictError('La reserva ya no esta activa para completar el desbloqueo');
      }

      const vehiculo = await manager
        .createQueryBuilder(VehiculoCompartido, 'v')
        .setLock('pessimistic_write')
        .where('v.id = :id', { id: reserva.vehiculoId })
        .getOne();

      if (!vehiculo) {
        throw new NotFoundError(`Vehiculo ${reserva.vehiculoId} no encontrado`);
      }

      reserva.estado = 'DESBLOQUEADA';
      reserva.desbloqueadoEn = new Date();
      reserva.codigoProveedor = codigoProveedor;
      reserva.ultimoErrorDesbloqueo = null;
      await manager.save(ReservaVehiculo, reserva);

      vehiculo.estado = 'EN_USO';
      await manager.save(VehiculoCompartido, vehiculo);

      reserva.vehiculo = vehiculo;
      return { reserva, vehiculo };
    });
  }

  async recordUnlockFailure(reservaId: string, mensajeError: string): Promise<void> {
    await this.reservaRepo.update(
      { id: reservaId, estado: 'ACTIVA' },
      { ultimoErrorDesbloqueo: mensajeError },
    );
  }

  async finishReserva(
    reservaId: string,
    actorId: string,
    isOperador: boolean,
  ): Promise<{ reserva: ReservaVehiculo; vehiculo: VehiculoCompartido }> {
    return AppDataSource.transaction(async (manager) => {
      const reserva = await manager
        .createQueryBuilder(ReservaVehiculo, 'r')
        .setLock('pessimistic_write')
        .where('r.id = :id', { id: reservaId })
        .getOne();

      if (!reserva) {
        throw new NotFoundError(`Reserva ${reservaId} no encontrada`);
      }
      if (!isOperador && reserva.ciudadanoId !== actorId) {
        throw new ForbiddenError('No puedes finalizar el viaje de otro ciudadano');
      }
      if (reserva.estado !== 'DESBLOQUEADA') {
        throw new ConflictError(
          `Solo se puede finalizar una reserva DESBLOQUEADA (estado actual: ${reserva.estado})`,
        );
      }

      const vehiculo = await manager
        .createQueryBuilder(VehiculoCompartido, 'v')
        .setLock('pessimistic_write')
        .where('v.id = :id', { id: reserva.vehiculoId })
        .getOne();

      if (!vehiculo) {
        throw new NotFoundError(`Vehiculo ${reserva.vehiculoId} no encontrado`);
      }

      reserva.estado = 'FINALIZADA';
      reserva.finalizadoEn = new Date();
      await manager.save(ReservaVehiculo, reserva);

      if (vehiculo.estado !== 'DANADO') {
        vehiculo.estado = 'DISPONIBLE';
        if (vehiculo.tipo === 'SCOOTER') {
          vehiculo.bateriaPorcentaje = Math.max(5, vehiculo.bateriaPorcentaje - 3);
        }
        await manager.save(VehiculoCompartido, vehiculo);
      }

      reserva.vehiculo = vehiculo;
      return { reserva, vehiculo };
    });
  }

  async cancelReserva(
    reservaId: string,
    actorId: string,
    isOperador: boolean,
  ): Promise<{ reserva: ReservaVehiculo; vehiculo: VehiculoCompartido }> {
    return AppDataSource.transaction(async (manager) => {
      const reserva = await manager
        .createQueryBuilder(ReservaVehiculo, 'r')
        .setLock('pessimistic_write')
        .where('r.id = :id', { id: reservaId })
        .getOne();

      if (!reserva) {
        throw new NotFoundError(`Reserva ${reservaId} no encontrada`);
      }
      if (!isOperador && reserva.ciudadanoId !== actorId) {
        throw new ForbiddenError('No puedes cancelar la reserva de otro ciudadano');
      }
      if (reserva.estado !== 'ACTIVA') {
        throw new ConflictError(
          `Solo se puede cancelar una reserva ACTIVA (estado actual: ${reserva.estado})`,
        );
      }

      const vehiculo = await manager
        .createQueryBuilder(VehiculoCompartido, 'v')
        .setLock('pessimistic_write')
        .where('v.id = :id', { id: reserva.vehiculoId })
        .getOne();

      if (!vehiculo) {
        throw new NotFoundError(`Vehiculo ${reserva.vehiculoId} no encontrado`);
      }

      reserva.estado = 'CANCELADA';
      reserva.finalizadoEn = new Date();
      await manager.save(ReservaVehiculo, reserva);

      if (vehiculo.estado === 'RESERVADO') {
        vehiculo.estado = 'DISPONIBLE';
        await manager.save(VehiculoCompartido, vehiculo);
      }

      reserva.vehiculo = vehiculo;
      return { reserva, vehiculo };
    });
  }

  async createDamageReportWithLock(input: {
    vehiculoId: string;
    ciudadanoId: string;
    tipoDanio: TipoDanio;
    severidad: SeveridadDanio;
    descripcion: string;
  }): Promise<{ reporte: ReporteDanio; vehiculo: VehiculoCompartido }> {
    return AppDataSource.transaction(async (manager) => {
      const vehiculo = await manager
        .createQueryBuilder(VehiculoCompartido, 'v')
        .setLock('pessimistic_write')
        .where('v.id = :id', { id: input.vehiculoId })
        .getOne();

      if (!vehiculo) {
        throw new NotFoundError(`Vehiculo ${input.vehiculoId} no encontrado`);
      }

      vehiculo.estado = 'DANADO';
      await manager.save(VehiculoCompartido, vehiculo);

      // Cancelar/finalizar reservas activas sobre el vehiculo retirado por danio
      await manager
        .createQueryBuilder()
        .update(ReservaVehiculo)
        .set({ estado: 'CANCELADA', finalizadoEn: new Date() })
        .where('vehiculo_id = :vehiculoId', { vehiculoId: vehiculo.id })
        .andWhere('estado IN (:...estados)', { estados: ['ACTIVA', 'DESBLOQUEADA'] })
        .execute();

      const reporte = manager.create(ReporteDanio, {
        vehiculoId: vehiculo.id,
        ciudadanoId: input.ciudadanoId,
        tipoDanio: input.tipoDanio,
        severidad: input.severidad,
        descripcion: input.descripcion,
      });
      const savedReporte = await manager.save(ReporteDanio, reporte);
      savedReporte.vehiculo = vehiculo;

      return { reporte: savedReporte, vehiculo };
    });
  }

  async restoreDamagedVehicle(vehiculoId: string): Promise<VehiculoCompartido> {
    return AppDataSource.transaction(async (manager) => {
      const vehiculo = await manager
        .createQueryBuilder(VehiculoCompartido, 'v')
        .setLock('pessimistic_write')
        .where('v.id = :id', { id: vehiculoId })
        .getOne();

      if (!vehiculo) {
        throw new NotFoundError(`Vehiculo ${vehiculoId} no encontrado`);
      }

      vehiculo.estado = 'DISPONIBLE';
      vehiculo.bateriaPorcentaje = Math.max(vehiculo.bateriaPorcentaje, 85);
      return manager.save(VehiculoCompartido, vehiculo);
    });
  }
}
