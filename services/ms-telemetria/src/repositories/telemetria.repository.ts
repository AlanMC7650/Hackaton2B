import crypto from 'node:crypto';
import type { VehiculoPosicionEvent } from '@urbanflow/shared';
import { AppDataSource, initDataSource } from '../config/data-source';
import { AlertaRetrasoEmitida } from '../entities/AlertaRetrasoEmitida.entity';
import { PosicionVehiculo } from '../entities/PosicionVehiculo.entity';

export interface LatestVehicleRow {
  vehiculoId: string;
  tipo: 'BUS' | 'METRO';
  linea: string;
  corredorId: string;
  conductorId: string | null;
  lat: number;
  lng: number;
  velocidadActualKmh: number;
  velocidadUltimoMinKmh: number;
  proximaParadaId: string;
  distanciaProximaParadaM: number;
  retrasoSegundos: number;
  ocupacionPorcentaje: number;
  registradoEn: string;
}

export interface CompactionStatus {
  hypertable: string;
  continuousAggregate: string;
  retentionWindow: string;
  totalPosicionesRaw: number;
  bucketsHorariosCompactados: number;
  politicasActivas: Array<{ procName: string; scheduleInterval: string }>;
}

export class TelemetriaRepository {
  private async ensureReady(): Promise<boolean> {
    if (AppDataSource.isInitialized) return true;
    try {
      await initDataSource();
      return AppDataSource.isInitialized;
    } catch {
      return false;
    }
  }

  async savePosition(event: VehiculoPosicionEvent): Promise<PosicionVehiculo> {
    await this.ensureReady();
    const repo = AppDataSource.getRepository(PosicionVehiculo);
    const entity = repo.create({
      id: crypto.randomUUID(),
      registradoEn: new Date(event.timestamp),
      vehiculoId: event.vehiculoId,
      tipo: event.tipo,
      linea: event.linea,
      corredorId: event.corredorId,
      conductorId: event.conductorId ?? null,
      lat: event.lat,
      lng: event.lng,
      velocidadKmh: event.velocidadKmh,
      proximaParadaId: event.proximaParadaId,
      distanciaProximaParadaM: event.distanciaProximaParadaM,
      retrasoSegundos: event.retrasoSegundos,
      ocupacionPorcentaje: event.ocupacionPorcentaje,
    });
    return repo.save(entity);
  }

  async findLatestVehicles(filters?: {
    tipo?: 'BUS' | 'METRO';
    corredorId?: string;
    soloRetrasados?: boolean;
  }): Promise<LatestVehicleRow[]> {
    if (!(await this.ensureReady())) return [];

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters?.tipo) {
      params.push(filters.tipo);
      conditions.push(`u.tipo = $${params.length}`);
    }
    if (filters?.corredorId) {
      params.push(filters.corredorId);
      conditions.push(`u.corredor_id = $${params.length}`);
    }
    if (filters?.soloRetrasados) {
      conditions.push(`u.retraso_segundos > 300`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const rows = (await AppDataSource.query(
      `
      WITH ultimas AS (
        SELECT DISTINCT ON (vehiculo_id)
          vehiculo_id,
          tipo,
          linea,
          corredor_id,
          conductor_id,
          lat,
          lng,
          velocidad_kmh,
          proxima_parada_id,
          distancia_proxima_parada_m,
          retraso_segundos,
          ocupacion_porcentaje,
          registrado_en
        FROM posiciones_vehiculo
        WHERE registrado_en >= NOW() - INTERVAL '15 minutes'
        ORDER BY vehiculo_id, registrado_en DESC
      ),
      velocidad_minuto AS (
        SELECT
          vehiculo_id,
          AVG(velocidad_kmh) AS avg_vel_kmh
        FROM posiciones_vehiculo
        WHERE registrado_en >= NOW() - INTERVAL '1 minute'
        GROUP BY vehiculo_id
      )
      SELECT
        u.vehiculo_id AS "vehiculoId",
        u.tipo AS "tipo",
        u.linea AS "linea",
        u.corredor_id AS "corredorId",
        u.conductor_id AS "conductorId",
        u.lat::float AS "lat",
        u.lng::float AS "lng",
        u.velocidad_kmh::float AS "velocidadActualKmh",
        COALESCE(vm.avg_vel_kmh, u.velocidad_kmh)::float AS "velocidadUltimoMinKmh",
        u.proxima_parada_id AS "proximaParadaId",
        u.distancia_proxima_parada_m::float AS "distanciaProximaParadaM",
        u.retraso_segundos::int AS "retrasoSegundos",
        u.ocupacion_porcentaje::int AS "ocupacionPorcentaje",
        u.registrado_en AS "registradoEn"
      FROM ultimas u
      LEFT JOIN velocidad_minuto vm ON vm.vehiculo_id = u.vehiculo_id
      ${whereClause}
      ORDER BY u.tipo ASC, u.vehiculo_id ASC;
      `,
      params,
    )) as LatestVehicleRow[];

    return rows;
  }

  async findVehiclesApproachingStop(paradaId: string): Promise<LatestVehicleRow[]> {
    if (!(await this.ensureReady())) return [];

    const rows = (await AppDataSource.query(
      `
      WITH ultimas AS (
        SELECT DISTINCT ON (vehiculo_id)
          vehiculo_id,
          tipo,
          linea,
          corredor_id,
          conductor_id,
          lat,
          lng,
          velocidad_kmh,
          proxima_parada_id,
          distancia_proxima_parada_m,
          retraso_segundos,
          ocupacion_porcentaje,
          registrado_en
        FROM posiciones_vehiculo
        WHERE registrado_en >= NOW() - INTERVAL '15 minutes'
        ORDER BY vehiculo_id, registrado_en DESC
      ),
      velocidad_minuto AS (
        SELECT
          vehiculo_id,
          AVG(velocidad_kmh) AS avg_vel_kmh
        FROM posiciones_vehiculo
        WHERE registrado_en >= NOW() - INTERVAL '1 minute'
        GROUP BY vehiculo_id
      )
      SELECT
        u.vehiculo_id AS "vehiculoId",
        u.tipo AS "tipo",
        u.linea AS "linea",
        u.corredor_id AS "corredorId",
        u.conductor_id AS "conductorId",
        u.lat::float AS "lat",
        u.lng::float AS "lng",
        u.velocidad_kmh::float AS "velocidadActualKmh",
        COALESCE(vm.avg_vel_kmh, u.velocidad_kmh)::float AS "velocidadUltimoMinKmh",
        u.proxima_parada_id AS "proximaParadaId",
        u.distancia_proxima_parada_m::float AS "distanciaProximaParadaM",
        u.retraso_segundos::int AS "retrasoSegundos",
        u.ocupacion_porcentaje::int AS "ocupacionPorcentaje",
        u.registrado_en AS "registradoEn"
      FROM ultimas u
      LEFT JOIN velocidad_minuto vm ON vm.vehiculo_id = u.vehiculo_id
      WHERE u.proxima_parada_id = $1
      ORDER BY u.distancia_proxima_parada_m ASC;
      `,
      [paradaId],
    )) as LatestVehicleRow[];

    return rows;
  }

  async tryRegisterDelayAlert(input: {
    vehiculoId: string;
    tramoId: string;
    linea: string;
    corredorId: string;
    retrasoMinutos: number;
    eventId: string;
  }): Promise<boolean> {
    if (!(await this.ensureReady())) return true;

    const inserted = (await AppDataSource.query(
      `
      INSERT INTO alertas_retraso_emitidas (
        vehiculo_id,
        tramo_id,
        linea,
        corredor_id,
        retraso_minutos,
        event_id
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (vehiculo_id, tramo_id) DO NOTHING
      RETURNING id;
      `,
      [
        input.vehiculoId,
        input.tramoId,
        input.linea,
        input.corredorId,
        input.retrasoMinutos,
        input.eventId,
      ],
    )) as Array<{ id: string }>;

    return inserted.length > 0;
  }

  async findRecentDelayAlerts(limit = 30): Promise<AlertaRetrasoEmitida[]> {
    if (!(await this.ensureReady())) return [];
    return AppDataSource.getRepository(AlertaRetrasoEmitida).find({
      order: { emitidoEn: 'DESC' },
      take: limit,
    });
  }

  async getCompactionStatus(): Promise<CompactionStatus> {
    if (!(await this.ensureReady())) {
      return {
        hypertable: 'posiciones_vehiculo',
        continuousAggregate: 'posiciones_vehiculo_horaria',
        retentionWindow: '7 days',
        totalPosicionesRaw: 0,
        bucketsHorariosCompactados: 0,
        politicasActivas: [],
      };
    }

    const [rawCount] = (await AppDataSource.query(
      `SELECT COUNT(*)::int AS total FROM posiciones_vehiculo;`,
    )) as Array<{ total: number }>;

    let aggTotal = 0;
    try {
      const [aggCount] = (await AppDataSource.query(
        `SELECT COUNT(*)::int AS total FROM posiciones_vehiculo_horaria;`,
      )) as Array<{ total: number }>;
      aggTotal = aggCount?.total ?? 0;
    } catch {
      aggTotal = 0;
    }

    let jobs: Array<{ procName: string; scheduleInterval: string }> = [];
    try {
      jobs = (await AppDataSource.query(
        `
        SELECT
          proc_name AS "procName",
          schedule_interval::text AS "scheduleInterval"
        FROM timescaledb_information.jobs
        WHERE proc_name IN ('policy_refresh_continuous_aggregate', 'policy_retention');
        `,
      )) as Array<{ procName: string; scheduleInterval: string }>;
    } catch {
      jobs = [];
    }

    return {
      hypertable: 'posiciones_vehiculo',
      continuousAggregate: 'posiciones_vehiculo_horaria',
      retentionWindow: '7 days',
      totalPosicionesRaw: rawCount?.total ?? 0,
      bucketsHorariosCompactados: aggTotal,
      politicasActivas: jobs,
    };
  }
}
