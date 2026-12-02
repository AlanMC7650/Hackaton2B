import crypto from 'node:crypto';
import {
  CORREDORES,
  KAFKA_TOPICS,
  type BusReenrutadoEvent,
  type BusRetrasadoEvent,
  type CongestionPrevistaEvent,
  type KafkaTopic,
  type VehiculoCompartidoEventoEvent,
  type VehiculoPosicionEvent,
  type ViajePagadoEvent,
} from '@urbanflow/shared';
import { MetricaMovilidad } from '../entities/MetricaMovilidad.entity';
import type { AnaliticaRepository } from '../repositories/analitica.repository';

// Municipal benchmark: target 30% CO2 reduction (~25 kg demo daily target per active corridor)
const META_CO2_DEMO_GRAMOS = 25_000;

export class AnaliticaService {
  constructor(private readonly repository: AnaliticaRepository) {}

  async getOverview() {
    const summary = await this.repository.getGlobalSummary();
    return {
      service: 'ms-analitica',
      hu: 'HU-11',
      owner: 'I5',
      mvp: 'MVP 3',
      dbType: 'timescaledb',
      dbName: 'urbanflow_analitica',
      vistasContinuas: ['kpi_movilidad_minuto', 'kpi_movilidad_hora'],
      ready: true,
      ...summary,
    };
  }

  async ingestEvent(topic: KafkaTopic, payload: unknown): Promise<void> {
    const entity = new MetricaMovilidad();
    entity.id = crypto.randomUUID();
    entity.tipoEvento = topic;
    entity.corredorId = 'GENERAL';
    entity.vehiculoId = null;
    entity.velocidadKmh = null;
    entity.ocupacionPorcentaje = null;
    entity.puntual = null;
    entity.co2EvitadoGramos = 0;
    entity.montoViaje = 0;
    entity.indiceCongestion = null;

    if (topic === KAFKA_TOPICS.VEHICULO_POSICION) {
      const ev = payload as VehiculoPosicionEvent;
      entity.registradoEn = new Date(ev.timestamp);
      entity.corredorId = ev.corredorId || 'GENERAL';
      entity.vehiculoId = ev.vehiculoId;
      entity.velocidadKmh = ev.velocidadKmh;
      entity.ocupacionPorcentaje = ev.ocupacionPorcentaje;
      entity.puntual = ev.retrasoSegundos <= 300;
      // Approximate avoided CO2 per active public transit telemetry tick
      entity.co2EvitadoGramos = ev.tipo === 'METRO' ? 28 : 14;
    } else if (topic === KAFKA_TOPICS.BUS_RETRASADO) {
      const ev = payload as BusRetrasadoEvent;
      entity.registradoEn = new Date(ev.timestamp);
      entity.corredorId = ev.corredorId || 'GENERAL';
      entity.vehiculoId = ev.vehiculoId;
      entity.puntual = false;
    } else if (topic === KAFKA_TOPICS.VIAJE_PAGADO) {
      const ev = payload as ViajePagadoEvent;
      entity.registradoEn = new Date(ev.timestamp);
      entity.corredorId = ev.corredorId || 'COR-01';
      entity.co2EvitadoGramos = ev.co2EvitadoGramos ?? 180;
      entity.montoViaje = ev.montoTotal ?? 0;
    } else if (topic === KAFKA_TOPICS.BUS_REENRUTADO) {
      const ev = payload as BusReenrutadoEvent;
      entity.registradoEn = new Date(ev.publicadoEn ?? ev.timestamp);
      entity.corredorId = ev.corredorOrigenId || 'GENERAL';
      entity.vehiculoId = ev.vehiculoId;
    } else if (topic === KAFKA_TOPICS.CONGESTION_PREVISTA) {
      const ev = payload as CongestionPrevistaEvent;
      entity.registradoEn = new Date(ev.timestamp);
      entity.corredorId = ev.corredorId || 'GENERAL';
      entity.velocidadKmh = ev.velocidadActualKmh;
      entity.indiceCongestion = ev.indiceCongestionPrevisto;
    } else if (topic === KAFKA_TOPICS.VEHICULO_COMPARTIDO_EVENTO) {
      const ev = payload as VehiculoCompartidoEventoEvent;
      entity.registradoEn = new Date(ev.timestamp);
      entity.vehiculoId = ev.vehiculoId;
      entity.co2EvitadoGramos =
        ev.accion === 'DESBLOQUEADO' || ev.accion === 'FINALIZADO' ? 210 : 0;
    } else {
      entity.registradoEn = new Date();
    }

    await this.repository.saveMetric(entity);
  }

  async getDashboardKpis(granularity: 'minuto' | 'hora' = 'minuto') {
    const [global, rawCorridors, series] = await Promise.all([
      this.repository.getGlobalSummary(),
      this.repository.getCorridorKpis(),
      this.repository.getContinuousSeries(granularity, undefined, 24),
    ]);

    const byId = new Map(rawCorridors.map((c) => [c.corredorId, c]));
    const flujoPorCorredor = CORREDORES.map((cor) => {
      const metrics = byId.get(cor.id);
      return {
        corredorId: cor.id,
        corredorNombre: cor.nombre,
        zona: cor.zona,
        flujoVehicular: metrics?.flujoVehicular ?? 0,
        vehiculosUnicos: metrics?.vehiculosUnicos ?? 0,
        velocidadPromedioKmh: metrics?.velocidadPromedioKmh ?? 0,
        ocupacionPromedio: metrics?.ocupacionPromedio ?? 0,
        puntualidadPorcentaje: metrics?.puntualidadPorcentaje ?? 100,
        co2EvitadoGramos: metrics?.co2EvitadoGramos ?? 0,
        congestionPromedio: metrics?.congestionPromedio ?? 0,
      };
    });

    const co2EvitadoKg = Number((global.co2EvitadoGramos / 1000).toFixed(2));
    const reduccionEmisionesEstimadaPct = Number(
      Math.min(30, (global.co2EvitadoGramos / META_CO2_DEMO_GRAMOS) * 30).toFixed(1),
    );

    return {
      actualizadoEn: new Date().toISOString(),
      granularity,
      vistaContinua: series.vistaContinua,
      kpis: {
        flujoTotalEventos: global.flujoTotal,
        indicePuntualidadPorcentaje: global.puntualidadPorcentaje,
        emisionesEvitadasGramos: global.co2EvitadoGramos,
        emisionesEvitadasKg: co2EvitadoKg,
        ocupacionPromedioPorcentaje: global.ocupacionPromedio,
        metaReduccionCo2Porcentaje: 30,
        avanceMetaReduccionPorcentaje: reduccionEmisionesEstimadaPct,
      },
      eventosConsumidos: {
        total: global.totalEventos,
        viajesPagados: global.viajesPagados,
        ingresosTotales: global.ingresosTotales,
        busesReenrutados: global.busesReenrutados,
        alertasCongestion: global.alertasCongestion,
        movilidadCompartida: global.eventosMovilidadCompartida,
      },
      flujoPorCorredor,
      serieTemporal: series.puntos,
    };
  }

  async getSeries(
    granularity: 'minuto' | 'hora' = 'minuto',
    corredorId?: string,
    limit = 30,
  ) {
    return this.repository.getContinuousSeries(granularity, corredorId, limit);
  }
}
