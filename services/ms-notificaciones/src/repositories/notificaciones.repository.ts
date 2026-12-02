import { Repository } from 'typeorm';
import { ConflictError, ForbiddenError, NotFoundError, privatizeCount } from '@urbanflow/shared';
import { AppDataSource } from '../config/data-source';
import { ConteoZonaAnonimizado } from '../entities/ConteoZonaAnonimizado.entity';
import { Notificacion } from '../entities/Notificacion.entity';
import { UbicacionTemporal } from '../entities/UbicacionTemporal.entity';
import { ViajeActivo } from '../entities/ViajeActivo.entity';

export interface CloseTripPrivacySummary {
  viaje: ViajeActivo;
  ubicacionesExactasEliminadas: number;
  zonasAgregadas: Array<{
    zona: string;
    ventanaHora: string;
    conteoPrivado: number;
    epsilon: number;
  }>;
}

export class NotificacionesRepository {
  private get viajeRepo(): Repository<ViajeActivo> {
    return AppDataSource.getRepository(ViajeActivo);
  }

  private get ubicacionRepo(): Repository<UbicacionTemporal> {
    return AppDataSource.getRepository(UbicacionTemporal);
  }

  private get notificacionRepo(): Repository<Notificacion> {
    return AppDataSource.getRepository(Notificacion);
  }

  private get conteoRepo(): Repository<ConteoZonaAnonimizado> {
    return AppDataSource.getRepository(ConteoZonaAnonimizado);
  }

  async countActiveTrips(): Promise<number> {
    return this.viajeRepo.count({ where: { estado: 'ACTIVO' } });
  }

  async countTemporaryLocations(): Promise<number> {
    return this.ubicacionRepo.count();
  }

  async findActiveTripByUser(ciudadanoId: string): Promise<ViajeActivo | null> {
    return this.viajeRepo.findOne({
      where: { ciudadanoId, estado: 'ACTIVO' },
      order: { iniciadoEn: 'DESC' },
    });
  }

  async countLocationsForTrip(viajeId: string): Promise<number> {
    return this.ubicacionRepo.count({ where: { viajeId } });
  }

  async startActiveTrip(input: {
    ciudadanoId: string;
    rolUsuario: string;
    linea: string;
    corredorId: string;
    vehiculoId?: string | null;
    zonaOrigen: string;
    lat?: number;
    lng?: number;
  }): Promise<{ viaje: ViajeActivo; ubicacionesRegistradas: number }> {
    return AppDataSource.transaction(async (manager) => {
      const existing = await manager.findOne(ViajeActivo, {
        where: { ciudadanoId: input.ciudadanoId, estado: 'ACTIVO' },
      });

      if (existing) {
        throw new ConflictError(
          `Ya tienes un viaje activo en la linea ${existing.linea} (${existing.corredorId}). Finalizalo antes de iniciar uno nuevo.`,
          { viajeActivoId: existing.id },
        );
      }

      const viaje = manager.create(ViajeActivo, {
        ciudadanoId: input.ciudadanoId,
        rolUsuario: input.rolUsuario,
        linea: input.linea,
        corredorId: input.corredorId,
        vehiculoId: input.vehiculoId ?? null,
        zonaOrigen: input.zonaOrigen,
        zonaActual: input.zonaOrigen,
        estado: 'ACTIVO',
        iniciadoEn: new Date(),
      });
      const savedViaje = await manager.save(ViajeActivo, viaje);

      let ubicacionesRegistradas = 0;
      if (typeof input.lat === 'number' && typeof input.lng === 'number') {
        const ubicacion = manager.create(UbicacionTemporal, {
          viajeId: savedViaje.id,
          ciudadanoId: input.ciudadanoId,
          lat: input.lat,
          lng: input.lng,
          zona: input.zonaOrigen,
        });
        await manager.save(UbicacionTemporal, ubicacion);
        ubicacionesRegistradas = 1;
      }

      return { viaje: savedViaje, ubicacionesRegistradas };
    });
  }

  /**
   * Guarda una ubicacion exacta UNICAMENTE si el viaje esta ACTIVO (HU-10 CA-01).
   */
  async recordLocationForActiveTrip(input: {
    viajeId: string;
    ciudadanoId: string;
    lat: number;
    lng: number;
    zona: string;
  }): Promise<{ ubicacion: UbicacionTemporal; totalUbicacionesViaje: number }> {
    return AppDataSource.transaction(async (manager) => {
      const viaje = await manager
        .createQueryBuilder(ViajeActivo, 'v')
        .setLock('pessimistic_write')
        .where('v.id = :id', { id: input.viajeId })
        .getOne();

      if (!viaje) {
        throw new NotFoundError(`Viaje ${input.viajeId} no encontrado`);
      }
      if (viaje.ciudadanoId !== input.ciudadanoId) {
        throw new ForbiddenError('No puedes registrar ubicaciones en el viaje de otro usuario');
      }
      if (viaje.estado !== 'ACTIVO') {
        throw new ConflictError(
          'No se almacenan ubicaciones cuando el viaje no esta activo (politica de privacidad HU-10)',
          { viajeId: viaje.id, estado: viaje.estado },
        );
      }

      const ubicacion = manager.create(UbicacionTemporal, {
        viajeId: viaje.id,
        ciudadanoId: input.ciudadanoId,
        lat: input.lat,
        lng: input.lng,
        zona: input.zona,
      });
      const saved = await manager.save(UbicacionTemporal, ubicacion);

      if (viaje.zonaActual !== input.zona) {
        viaje.zonaActual = input.zona;
        await manager.save(ViajeActivo, viaje);
      }

      const totalUbicacionesViaje = await manager.count(UbicacionTemporal, {
        where: { viajeId: viaje.id },
      });

      return { ubicacion: saved, totalUbicacionesViaje };
    });
  }

  /**
   * Al cerrar el viaje (HU-10 CA-04 / ADR-006):
   * 1) Elimina PERMANENTEMENTE todas las ubicaciones exactas del viaje.
   * 2) Agrega unicamente un conteo por zona con ruido Laplace (privacidad diferencial).
   */
  async closeTripAndAnonymize(
    viajeId: string,
    ciudadanoId: string,
    epsilon = 1.0,
  ): Promise<CloseTripPrivacySummary> {
    return AppDataSource.transaction(async (manager) => {
      const viaje = await manager
        .createQueryBuilder(ViajeActivo, 'v')
        .setLock('pessimistic_write')
        .where('v.id = :id', { id: viajeId })
        .getOne();

      if (!viaje) {
        throw new NotFoundError(`Viaje ${viajeId} no encontrado`);
      }
      if (viaje.ciudadanoId !== ciudadanoId) {
        throw new ForbiddenError('No puedes cerrar el viaje de otro usuario');
      }
      if (viaje.estado !== 'ACTIVO') {
        throw new ConflictError(`El viaje ${viaje.id} ya fue finalizado`);
      }

      // Agrupar zonas visitadas antes de destruir las coordenadas exactas
      const ubicaciones = await manager.find(UbicacionTemporal, {
        where: { viajeId: viaje.id },
      });

      const zonasVisitadas = new Map<string, number>();
      for (const u of ubicaciones) {
        zonasVisitadas.set(u.zona, (zonasVisitadas.get(u.zona) ?? 0) + 1);
      }
      if (zonasVisitadas.size === 0) {
        zonasVisitadas.set(viaje.zonaActual || viaje.zonaOrigen, 1);
      }

      // Eliminacion irreversible de todas las ubicaciones exactas del viaje
      const deleteResult = await manager.delete(UbicacionTemporal, { viajeId: viaje.id });
      const ubicacionesExactasEliminadas = deleteResult.affected ?? ubicaciones.length;

      const now = new Date();
      const hourBucket = new Date(
        Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          now.getUTCDate(),
          now.getUTCHours(),
          0,
          0,
        ),
      ).toISOString();

      const zonasAgregadas: CloseTripPrivacySummary['zonasAgregadas'] = [];

      for (const [zona] of zonasVisitadas.entries()) {
        let registro = await manager.findOne(ConteoZonaAnonimizado, {
          where: { zona, ventanaHora: hourBucket },
        });

        // Cada viaje aporta 1 al conteo real de la zona y se aplica ruido Laplace Lap(0, 1/epsilon)
        if (!registro) {
          const conteoPrivado = privatizeCount(1, epsilon);
          registro = manager.create(ConteoZonaAnonimizado, {
            zona,
            ventanaHora: hourBucket,
            conteoPrivado,
            epsilon,
            viajesAgregados: 1,
          });
        } else {
          const nuevoConteoExacto = registro.viajesAgregados + 1;
          registro.viajesAgregados = nuevoConteoExacto;
          registro.conteoPrivado = privatizeCount(nuevoConteoExacto, epsilon);
          registro.epsilon = epsilon;
        }

        const saved = await manager.save(ConteoZonaAnonimizado, registro);
        zonasAgregadas.push({
          zona: saved.zona,
          ventanaHora: saved.ventanaHora,
          conteoPrivado: saved.conteoPrivado,
          epsilon: saved.epsilon,
        });
      }

      viaje.estado = 'FINALIZADO';
      viaje.finalizadoEn = now;
      viaje.ubicacionesEliminadasCount = ubicacionesExactasEliminadas;
      const savedViaje = await manager.save(ViajeActivo, viaje);

      return {
        viaje: savedViaje,
        ubicacionesExactasEliminadas,
        zonasAgregadas,
      };
    });
  }

  async findMatchingActiveTrips(criteria: {
    corredorId?: string;
    linea?: string;
    vehiculoId?: string;
  }): Promise<ViajeActivo[]> {
    const qb = this.viajeRepo
      .createQueryBuilder('v')
      .where('v.estado = :estado', { estado: 'ACTIVO' });

    const conditions: string[] = [];
    const params: Record<string, string> = {};

    if (criteria.corredorId) {
      conditions.push('v.corredor_id = :corredorId');
      params.corredorId = criteria.corredorId;
    }
    if (criteria.linea) {
      conditions.push('v.linea = :linea');
      params.linea = criteria.linea;
    }
    if (criteria.vehiculoId) {
      conditions.push('v.vehiculo_id = :vehiculoId');
      params.vehiculoId = criteria.vehiculoId;
    }

    if (conditions.length === 0) return [];

    qb.andWhere(`(${conditions.join(' OR ')})`, params);
    return qb.getMany();
  }

  async createNotificacion(data: Partial<Notificacion>): Promise<Notificacion> {
    const entity = this.notificacionRepo.create(data);
    return this.notificacionRepo.save(entity);
  }

  async findNotificacionesByUser(destinatarioId: string, limit = 40): Promise<Notificacion[]> {
    return this.notificacionRepo.find({
      where: { destinatarioId },
      order: { creadoEn: 'DESC' },
      take: limit,
    });
  }

  async markNotificacionAsRead(id: string, destinatarioId: string): Promise<Notificacion> {
    const notif = await this.notificacionRepo.findOne({ where: { id } });
    if (!notif) {
      throw new NotFoundError(`Notificacion ${id} no encontrada`);
    }
    if (notif.destinatarioId !== destinatarioId) {
      throw new ForbiddenError('No puedes modificar notificaciones de otro usuario');
    }
    notif.leida = true;
    return this.notificacionRepo.save(notif);
  }

  async findAnonymizedZoneCounts(limit = 30): Promise<ConteoZonaAnonimizado[]> {
    return this.conteoRepo.find({
      order: { actualizadoEn: 'DESC' },
      take: limit,
    });
  }
}
