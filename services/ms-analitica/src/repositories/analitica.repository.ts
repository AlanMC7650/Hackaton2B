import { AppDataSource, initDataSource } from '../config/data-source';
import { MetricaMovilidad } from '../entities/MetricaMovilidad.entity';

export interface CorridorKpiRow {
  corredorId: string;
  flujoVehicular: number;
  vehiculosUnicos: number;
  velocidadPromedioKmh: number;
  ocupacionPromedio: number;
  puntualidadPorcentaje: number;
  co2EvitadoGramos: number;
  congestionPromedio: number;
}

export interface TimeSeriesPoint {
  bucket: string;
  flujoVehicular: number;
  puntualidadPorcentaje: number;
  ocupacionPromedio: number;
  co2EvitadoGramos: number;
  velocidadPromedioKmh: number;
}

export class AnaliticaRepository {
  private async ensureReady(): Promise<boolean> {
    if (AppDataSource.isInitialized) return true;
    try {
      await initDataSource();
      return AppDataSource.isInitialized;
    } catch {
      return false;
    }
  }

  async saveMetric(metric: MetricaMovilidad): Promise<void> {
    if (!(await this.ensureReady())) return;
    await AppDataSource.getRepository(MetricaMovilidad).save(metric);
  }

  async getGlobalSummary(): Promise<{
    totalEventos: number;
    flujoTotal: number;
    puntualidadPorcentaje: number;
    ocupacionPromedio: number;
    co2EvitadoGramos: number;
    ingresosTotales: number;
    viajesPagados: number;
    busesReenrutados: number;
    alertasCongestion: number;
    eventosMovilidadCompartida: number;
  }> {
    if (!(await this.ensureReady())) {
      return {
        totalEventos: 0,
        flujoTotal: 0,
        puntualidadPorcentaje: 100,
        ocupacionPromedio: 0,
        co2EvitadoGramos: 0,
        ingresosTotales: 0,
        viajesPagados: 0,
        busesReenrutados: 0,
        alertasCongestion: 0,
        eventosMovilidadCompartida: 0,
      };
    }

    const [row] = (await AppDataSource.query(`
      SELECT
        COUNT(*)::int AS "totalEventos",
        COUNT(*) FILTER (WHERE tipo_evento = 'vehiculo.posicion')::int AS "flujoTotal",
        COALESCE(
          ROUND(
            100.0 * COUNT(*) FILTER (WHERE puntual = TRUE) /
            NULLIF(COUNT(*) FILTER (WHERE puntual IS NOT NULL), 0),
            1
          ),
          100
        )::float AS "puntualidadPorcentaje",
        COALESCE(ROUND(AVG(ocupacion_porcentaje)::numeric, 1), 0)::float AS "ocupacionPromedio",
        COALESCE(ROUND(SUM(co2_evitado_gramos)::numeric, 1), 0)::float AS "co2EvitadoGramos",
        COALESCE(ROUND(SUM(monto_viaje)::numeric, 2), 0)::float AS "ingresosTotales",
        COUNT(*) FILTER (WHERE tipo_evento = 'viaje.pagado')::int AS "viajesPagados",
        COUNT(*) FILTER (WHERE tipo_evento = 'bus.reenrutado')::int AS "busesReenrutados",
        COUNT(*) FILTER (WHERE tipo_evento = 'congestion.prevista')::int AS "alertasCongestion",
        COUNT(*) FILTER (WHERE tipo_evento = 'vehiculo.compartido.evento')::int AS "eventosMovilidadCompartida"
      FROM metricas_movilidad
      WHERE registrado_en >= NOW() - INTERVAL '24 hours';
    `)) as Array<{
      totalEventos: number;
      flujoTotal: number;
      puntualidadPorcentaje: number;
      ocupacionPromedio: number;
      co2EvitadoGramos: number;
      ingresosTotales: number;
      viajesPagados: number;
      busesReenrutados: number;
      alertasCongestion: number;
      eventosMovilidadCompartida: number;
    }>;

    return (
      row ?? {
        totalEventos: 0,
        flujoTotal: 0,
        puntualidadPorcentaje: 100,
        ocupacionPromedio: 0,
        co2EvitadoGramos: 0,
        ingresosTotales: 0,
        viajesPagados: 0,
        busesReenrutados: 0,
        alertasCongestion: 0,
        eventosMovilidadCompartida: 0,
      }
    );
  }

  async getCorridorKpis(): Promise<CorridorKpiRow[]> {
    if (!(await this.ensureReady())) return [];

    const rows = (await AppDataSource.query(`
      SELECT
        corredor_id AS "corredorId",
        COUNT(*) FILTER (WHERE tipo_evento = 'vehiculo.posicion')::int AS "flujoVehicular",
        COUNT(DISTINCT vehiculo_id)::int AS "vehiculosUnicos",
        COALESCE(ROUND(AVG(velocidad_kmh)::numeric, 1), 0)::float AS "velocidadPromedioKmh",
        COALESCE(ROUND(AVG(ocupacion_porcentaje)::numeric, 1), 0)::float AS "ocupacionPromedio",
        COALESCE(
          ROUND(
            100.0 * COUNT(*) FILTER (WHERE puntual = TRUE) /
            NULLIF(COUNT(*) FILTER (WHERE puntual IS NOT NULL), 0),
            1
          ),
          100
        )::float AS "puntualidadPorcentaje",
        COALESCE(ROUND(SUM(co2_evitado_gramos)::numeric, 1), 0)::float AS "co2EvitadoGramos",
        COALESCE(ROUND(AVG(indice_congestion)::numeric, 3), 0)::float AS "congestionPromedio"
      FROM metricas_movilidad
      WHERE registrado_en >= NOW() - INTERVAL '1 hour'
        AND corredor_id <> 'GENERAL'
      GROUP BY corredor_id
      ORDER BY corredor_id ASC;
    `)) as CorridorKpiRow[];

    return rows;
  }

  async getContinuousSeries(
    granularity: 'minuto' | 'hora',
    corredorId?: string,
    limit = 30,
  ): Promise<{ vistaContinua: string; puntos: TimeSeriesPoint[] }> {
    const viewName =
      granularity === 'hora' ? 'kpi_movilidad_hora' : 'kpi_movilidad_minuto';
    if (!(await this.ensureReady())) {
      return { vistaContinua: viewName, puntos: [] };
    }

    const params: unknown[] = [];
    const whereCorridor = corredorId
      ? (() => {
          params.push(corredorId);
          return `WHERE corredor_id = $${params.length}`;
        })()
      : '';
    params.push(limit);

    // Query the TimescaleDB continuous aggregate directly (real-time aggregation enabled)
    try {
      const rows = (await AppDataSource.query(
        `
        SELECT
          bucket,
          SUM(flujo_vehicular)::int AS "flujoVehicular",
          COALESCE(
            ROUND(
              100.0 * SUM(muestras_puntuales) / NULLIF(SUM(muestras_puntualidad_total), 0),
              1
            ),
            100
          )::float AS "puntualidadPorcentaje",
          COALESCE(ROUND(AVG(ocupacion_promedio)::numeric, 1), 0)::float AS "ocupacionPromedio",
          COALESCE(ROUND(SUM(co2_evitado_gramos)::numeric, 1), 0)::float AS "co2EvitadoGramos",
          COALESCE(ROUND(AVG(velocidad_promedio_kmh)::numeric, 1), 0)::float AS "velocidadPromedioKmh"
        FROM ${viewName}
        ${whereCorridor}
        GROUP BY bucket
        ORDER BY bucket DESC
        LIMIT $${params.length};
        `,
        params,
      )) as TimeSeriesPoint[];

      return { vistaContinua: viewName, puntos: rows.reverse() };
    } catch {
      return { vistaContinua: viewName, puntos: [] };
    }
  }
}
