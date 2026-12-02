import { randomUUID } from 'crypto';
import { AppError } from '@urbanflow/shared';
import { AppDataSource } from '../config/data-source';
import {
  VehiculoCompartido,
  type EstadoVehiculoCompartido,
  type TipoVehiculoCompartido,
} from '../entities/VehiculoCompartido.entity';

export interface FiltroVehiculos {
  tipo?: TipoVehiculoCompartido;
  estado?: EstadoVehiculoCompartido;
  zona?: string;
  limit?: number;
}

const SEED_FLOTA: Array<Omit<VehiculoCompartido, 'creadoEn' | 'actualizadoEn'>> = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    codigo: 'SCT-LPZ-001',
    tipo: 'SCOOTER',
    proveedor: 'Lime Urban',
    estado: 'DISPONIBLE',
    bateriaPorcentaje: 92,
    zona: 'Estacion Central / Teleferico Rojo',
    lat: -16.4958,
    lng: -68.1336,
    tarifaDesbloqueo: 2.5,
    tarifaPorMinuto: 0.45,
    reservadoPor: null,
    reservaExpiraEn: null,
    reporteDanio: null,
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    codigo: 'SCT-LPZ-002',
    tipo: 'SCOOTER',
    proveedor: 'Bird Andes',
    estado: 'DISPONIBLE',
    bateriaPorcentaje: 78,
    zona: 'El Prado - Plaza Venezuela',
    lat: -16.5002,
    lng: -68.1319,
    tarifaDesbloqueo: 2.0,
    tarifaPorMinuto: 0.5,
    reservadoPor: null,
    reservaExpiraEn: null,
    reporteDanio: null,
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    codigo: 'BIC-LPZ-101',
    tipo: 'BICICLETA',
    proveedor: 'BiciPublica Metropoli',
    estado: 'DISPONIBLE',
    bateriaPorcentaje: 100,
    zona: 'Sopocachi - Plaza Abaroa',
    lat: -16.5104,
    lng: -68.1268,
    tarifaDesbloqueo: 1.5,
    tarifaPorMinuto: 0.25,
    reservadoPor: null,
    reservaExpiraEn: null,
    reporteDanio: null,
  },
  {
    id: '11111111-1111-4111-8111-111111111104',
    codigo: 'SCT-EAL-004',
    tipo: 'SCOOTER',
    proveedor: 'Lime Urban',
    estado: 'DISPONIBLE',
    bateriaPorcentaje: 85,
    zona: 'Ceja El Alto - Nodo Azul',
    lat: -16.5048,
    lng: -68.1632,
    tarifaDesbloqueo: 2.5,
    tarifaPorMinuto: 0.45,
    reservadoPor: null,
    reservaExpiraEn: null,
    reporteDanio: null,
  },
  {
    id: '11111111-1111-4111-8111-111111111105',
    codigo: 'BIC-LPZ-102',
    tipo: 'BICICLETA',
    proveedor: 'EcoBike Share',
    estado: 'DISPONIBLE',
    bateriaPorcentaje: 64,
    zona: 'Miraflores - Plaza Uyuni',
    lat: -16.4985,
    lng: -68.1205,
    tarifaDesbloqueo: 1.5,
    tarifaPorMinuto: 0.3,
    reservadoPor: null,
    reservaExpiraEn: null,
    reporteDanio: null,
  },
  {
    id: '11111111-1111-4111-8111-111111111106',
    codigo: 'SCT-LPZ-006',
    tipo: 'SCOOTER',
    proveedor: 'Bird Andes',
    estado: 'DANADO',
    bateriaPorcentaje: 41,
    zona: 'Obrajes - Calle 17',
    lat: -16.5261,
    lng: -68.1089,
    tarifaDesbloqueo: 2.0,
    tarifaPorMinuto: 0.5,
    reservadoPor: null,
    reservaExpiraEn: null,
    reporteDanio: '[FRENOS] Freno trasero con holgura reportado en patrulla',
  },
];

export class MovilidadRepository {
  private memoryStore: VehiculoCompartido[] = SEED_FLOTA.map((item) => ({
    ...item,
    creadoEn: new Date(),
    actualizadoEn: new Date(),
  }));

  private get repo() {
    return AppDataSource.getRepository(VehiculoCompartido);
  }

  async ensureSeeded(): Promise<void> {
    if (!AppDataSource.isInitialized) return;
    const count = await this.repo.count();
    if (count === 0) {
      await this.repo.save(this.repo.create(SEED_FLOTA));
      console.log('[ms-movilidad] Seed inicial cargado (6 vehiculos compartidos)');
    }
  }

  async liberarReservasExpiradas(): Promise<void> {
    const now = new Date();
    if (!AppDataSource.isInitialized) {
      for (const v of this.memoryStore) {
        if (v.estado === 'RESERVADO' && v.reservaExpiraEn && v.reservaExpiraEn <= now) {
          v.estado = 'DISPONIBLE';
          v.reservadoPor = null;
          v.reservaExpiraEn = null;
          v.actualizadoEn = now;
        }
      }
      return;
    }

    await this.repo
      .createQueryBuilder()
      .update(VehiculoCompartido)
      .set({
        estado: 'DISPONIBLE',
        reservadoPor: null,
        reservaExpiraEn: null,
      })
      .where('estado = :estado AND reserva_expira_en <= :now', {
        estado: 'RESERVADO',
        now,
      })
      .execute();
  }

  async findAll(filtros: FiltroVehiculos = {}): Promise<VehiculoCompartido[]> {
    await this.liberarReservasExpiradas();

    if (!AppDataSource.isInitialized) {
      return this.memoryStore
        .filter((v) => (!filtros.tipo || v.tipo === filtros.tipo))
        .filter((v) => (!filtros.estado || v.estado === filtros.estado))
        .filter((v) =>
          !filtros.zona ? true : v.zona.toLowerCase().includes(filtros.zona.toLowerCase()),
        )
        .slice(0, filtros.limit ?? 50);
    }

    const qb = this.repo.createQueryBuilder('v').orderBy('v.codigo', 'ASC');
    if (filtros.tipo) qb.andWhere('v.tipo = :tipo', { tipo: filtros.tipo });
    if (filtros.estado) qb.andWhere('v.estado = :estado', { estado: filtros.estado });
    if (filtros.zona) qb.andWhere('LOWER(v.zona) LIKE :zona', { zona: `%${filtros.zona.toLowerCase()}%` });
    qb.take(filtros.limit ?? 50);

    return qb.getMany();
  }

  async findById(id: string): Promise<VehiculoCompartido | null> {
    await this.liberarReservasExpiradas();
    if (!AppDataSource.isInitialized) {
      return this.memoryStore.find((v) => v.id === id) ?? null;
    }
    return this.repo.findOne({ where: { id } });
  }

  async reservarConBloqueo(
    id: string,
    ciudadanoId: string,
    minutosReserva: number,
  ): Promise<VehiculoCompartido> {
    await this.liberarReservasExpiradas();
    const expira = new Date(Date.now() + minutosReserva * 60 * 1000);

    if (!AppDataSource.isInitialized) {
      const item = this.memoryStore.find((v) => v.id === id);
      if (!item) throw new AppError(404, 'NOT_FOUND', 'Vehiculo no encontrado');
      if (item.estado !== 'DISPONIBLE') {
        throw new AppError(409, 'VEHICLE_UNAVAILABLE', `El vehiculo esta en estado ${item.estado}`);
      }
      if (item.bateriaPorcentaje < 15) {
        throw new AppError(422, 'LOW_BATTERY', 'Bateria insuficiente para iniciar viaje (<15%)');
      }
      item.estado = 'RESERVADO';
      item.reservadoPor = ciudadanoId;
      item.reservaExpiraEn = expira;
      item.actualizadoEn = new Date();
      return { ...item };
    }

    return AppDataSource.transaction(async (manager) => {
      const repoTx = manager.getRepository(VehiculoCompartido);
      const vehiculo = await repoTx.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!vehiculo) throw new AppError(404, 'NOT_FOUND', 'Vehiculo no encontrado');
      if (vehiculo.estado !== 'DISPONIBLE') {
        throw new AppError(
          409,
          'VEHICLE_UNAVAILABLE',
          `No se puede reservar: el vehiculo esta ${vehiculo.estado}`,
        );
      }
      if (vehiculo.bateriaPorcentaje < 15) {
        throw new AppError(422, 'LOW_BATTERY', 'Bateria insuficiente para reservar (<15%)');
      }

      vehiculo.estado = 'RESERVADO';
      vehiculo.reservadoPor = ciudadanoId;
      vehiculo.reservaExpiraEn = expira;
      return repoTx.save(vehiculo);
    });
  }

  async marcarEnUso(id: string, ciudadanoId: string): Promise<VehiculoCompartido> {
    await this.liberarReservasExpiradas();

    if (!AppDataSource.isInitialized) {
      const item = this.memoryStore.find((v) => v.id === id);
      if (!item) throw new AppError(404, 'NOT_FOUND', 'Vehiculo no encontrado');
      if (item.estado === 'DANADO' || item.estado === 'EN_USO') {
        throw new AppError(409, 'VEHICLE_UNAVAILABLE', `Vehiculo no disponible (${item.estado})`);
      }
      if (item.estado === 'RESERVADO' && item.reservadoPor && item.reservadoPor !== ciudadanoId) {
        throw new AppError(403, 'RESERVATION_OWNER_MISMATCH', 'Vehiculo reservado por otro usuario');
      }
      item.estado = 'EN_USO';
      item.reservadoPor = ciudadanoId;
      item.reservaExpiraEn = null;
      item.actualizadoEn = new Date();
      return { ...item };
    }

    return AppDataSource.transaction(async (manager) => {
      const repoTx = manager.getRepository(VehiculoCompartido);
      const vehiculo = await repoTx.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!vehiculo) throw new AppError(404, 'NOT_FOUND', 'Vehiculo no encontrado');
      if (vehiculo.estado === 'DANADO' || vehiculo.estado === 'EN_USO') {
        throw new AppError(409, 'VEHICLE_UNAVAILABLE', `Vehiculo no disponible (${vehiculo.estado})`);
      }
      if (
        vehiculo.estado === 'RESERVADO' &&
        vehiculo.reservadoPor &&
        vehiculo.reservadoPor !== ciudadanoId
      ) {
        throw new AppError(403, 'RESERVATION_OWNER_MISMATCH', 'Reservado por otro ciudadano');
      }

      vehiculo.estado = 'EN_USO';
      vehiculo.reservadoPor = ciudadanoId;
      vehiculo.reservaExpiraEn = null;
      return repoTx.save(vehiculo);
    });
  }

  async finalizarViaje(
    id: string,
    zonaDestino?: string,
    bateriaConsumida = 6,
  ): Promise<VehiculoCompartido> {
    if (!AppDataSource.isInitialized) {
      const item = this.memoryStore.find((v) => v.id === id);
      if (!item) throw new AppError(404, 'NOT_FOUND', 'Vehiculo no encontrado');
      item.estado = 'DISPONIBLE';
      item.reservadoPor = null;
      item.reservaExpiraEn = null;
      item.bateriaPorcentaje = Math.max(10, item.bateriaPorcentaje - bateriaConsumida);
      if (zonaDestino) item.zona = zonaDestino;
      item.actualizadoEn = new Date();
      return { ...item };
    }

    const vehiculo = await this.repo.findOne({ where: { id } });
    if (!vehiculo) throw new AppError(404, 'NOT_FOUND', 'Vehiculo no encontrado');

    vehiculo.estado = 'DISPONIBLE';
    vehiculo.reservadoPor = null;
    vehiculo.reservaExpiraEn = null;
    vehiculo.bateriaPorcentaje = Math.max(10, vehiculo.bateriaPorcentaje - bateriaConsumida);
    if (zonaDestino) vehiculo.zona = zonaDestino;

    return this.repo.save(vehiculo);
  }

  async reportarDanio(id: string, detalleDanio: string): Promise<VehiculoCompartido> {
    if (!AppDataSource.isInitialized) {
      const item = this.memoryStore.find((v) => v.id === id);
      if (!item) throw new AppError(404, 'NOT_FOUND', 'Vehiculo no encontrado');
      item.estado = 'DANADO';
      item.reservadoPor = null;
      item.reservaExpiraEn = null;
      item.reporteDanio = detalleDanio;
      item.actualizadoEn = new Date();
      return { ...item };
    }

    const vehiculo = await this.repo.findOne({ where: { id } });
    if (!vehiculo) throw new AppError(404, 'NOT_FOUND', 'Vehiculo no encontrado');

    vehiculo.estado = 'DANADO';
    vehiculo.reservadoPor = null;
    vehiculo.reservaExpiraEn = null;
    vehiculo.reporteDanio = detalleDanio;

    return this.repo.save(vehiculo);
  }

  async repararVehiculo(id: string): Promise<VehiculoCompartido> {
    if (!AppDataSource.isInitialized) {
      const item = this.memoryStore.find((v) => v.id === id);
      if (!item) throw new AppError(404, 'NOT_FOUND', 'Vehiculo no encontrado');
      item.estado = 'DISPONIBLE';
      item.reporteDanio = null;
      item.bateriaPorcentaje = 100;
      item.actualizadoEn = new Date();
      return { ...item };
    }

    const vehiculo = await this.repo.findOne({ where: { id } });
    if (!vehiculo) throw new AppError(404, 'NOT_FOUND', 'Vehiculo no encontrado');

    vehiculo.estado = 'DISPONIBLE';
    vehiculo.reporteDanio = null;
    vehiculo.bateriaPorcentaje = 100;
    return this.repo.save(vehiculo);
  }

  createId(): string {
    return randomUUID();
  }
}
