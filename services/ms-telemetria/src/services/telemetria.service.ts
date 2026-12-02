import crypto from 'node:crypto';
import {
  KAFKA_TOPICS,
  type BusRetrasadoEvent,
  type KafkaEventProducer,
  type VehiculoPosicionEvent,
} from '@urbanflow/shared';
import type {
  LatestVehicleRow,
  TelemetriaRepository,
} from '../repositories/telemetria.repository';

const DELAY_THRESHOLD_SECONDS = 300; // > 5 minutes (HU-03 CA-03)
const MIN_EFFECTIVE_SPEED_KMH = 3;

export interface ParadaCatalogItem {
  id: string;
  nombre: string;
  zona: string;
  lat: number;
  lng: number;
}

export const PARADAS_CATALOGO: ParadaCatalogItem[] = [
  { id: 'P01', nombre: 'Terminal Norte', zona: 'Norte', lat: -16.475, lng: -68.14 },
  { id: 'P02', nombre: 'Plaza Libertad', zona: 'Norte', lat: -16.481, lng: -68.136 },
  { id: 'P03', nombre: 'Estacion Central Metro', zona: 'Centro', lat: -16.489, lng: -68.135 },
  { id: 'P05', nombre: 'Plaza Mayor', zona: 'Centro', lat: -16.4957, lng: -68.1336 },
  { id: 'P06', nombre: 'Campus Universitario', zona: 'Centro', lat: -16.501, lng: -68.13 },
  { id: 'P09', nombre: 'Distrito Financiero', zona: 'Centro', lat: -16.508, lng: -68.129 },
  { id: 'P10', nombre: 'Estacion Sopocachi', zona: 'Oeste', lat: -16.511, lng: -68.128 },
  { id: 'P16', nombre: 'Curva de Holguin', zona: 'Sur', lat: -16.52, lng: -68.113 },
  { id: 'P18', nombre: 'Obrajes Calle 17', zona: 'Sur', lat: -16.531, lng: -68.101 },
  { id: 'P20', nombre: 'Calacoto Calle 21', zona: 'Sur', lat: -16.5415, lng: -68.081 },
];

export interface LlegadaCalculada {
  vehiculoId: string;
  tipo: 'BUS' | 'METRO';
  linea: string;
  corredorId: string;
  proximaParadaId: string;
  distanciaMetros: number;
  velocidadActualKmh: number;
  velocidadUltimoMinKmh: number;
  etaSegundos: number;
  etaMinutos: number;
  horaLlegadaExacta: string;
  retrasoSegundos: number;
  retrasoMinutos: number;
  retrasado: boolean;
  ocupacionPorcentaje: number;
  calculoBasadoEn: 'VELOCIDAD_REAL_ULTIMO_MINUTO';
}

export class TelemetriaService {
  // Fast in-memory dedup cache backed by DB unique constraint (vehiculo_id, tramo_id)
  private readonly emittedDelayKeys = new Set<string>();

  constructor(
    private readonly repository: TelemetriaRepository,
    private readonly producer: KafkaEventProducer,
  ) {}

  async getOverview() {
    const vehicles = await this.repository.findLatestVehicles();
    const delayed = vehicles.filter((v) => v.retrasoSegundos > DELAY_THRESHOLD_SECONDS);
    return {
      service: 'ms-telemetria',
      hu: 'HU-03',
      owner: 'I2',
      mvp: 'MVP 1',
      dbType: 'timescaledb',
      dbName: 'urbanflow_telemetria',
      ready: true,
      vehiculosActivos: vehicles.length,
      vehiculosRetrasados: delayed.length,
    };
  }

  computeEtaFromTelemetry(row: LatestVehicleRow): LlegadaCalculada {
    const speedKmh = Math.max(row.velocidadUltimoMinKmh || row.velocidadActualKmh, MIN_EFFECTIVE_SPEED_KMH);
    const speedMps = (speedKmh * 1000) / 3600;
    const etaSegundos = Math.max(5, Math.round(row.distanciaProximaParadaM / speedMps));
    const etaMinutos = Number((etaSegundos / 60).toFixed(1));
    const arrivalTime = new Date(Date.now() + etaSegundos * 1000).toISOString();

    return {
      vehiculoId: row.vehiculoId,
      tipo: row.tipo,
      linea: row.linea,
      corredorId: row.corredorId,
      proximaParadaId: row.proximaParadaId,
      distanciaMetros: Math.round(row.distanciaProximaParadaM),
      velocidadActualKmh: Number(row.velocidadActualKmh.toFixed(1)),
      velocidadUltimoMinKmh: Number(speedKmh.toFixed(1)),
      etaSegundos,
      etaMinutos,
      horaLlegadaExacta: arrivalTime,
      retrasoSegundos: row.retrasoSegundos,
      retrasoMinutos: Number((row.retrasoSegundos / 60).toFixed(1)),
      retrasado: row.retrasoSegundos > DELAY_THRESHOLD_SECONDS,
      ocupacionPorcentaje: row.ocupacionPorcentaje,
      calculoBasadoEn: 'VELOCIDAD_REAL_ULTIMO_MINUTO',
    };
  }

  async processPositionEvent(event: VehiculoPosicionEvent): Promise<{
    saved: boolean;
    delayPublished: boolean;
    tramoId?: string;
  }> {
    await this.repository.savePosition(event);

    let delayPublished = false;
    const tramoId = `${event.linea}:${event.proximaParadaId}`;
    const dedupKey = `${event.vehiculoId}::${tramoId}`;

    if (event.tipo === 'BUS' && event.retrasoSegundos > DELAY_THRESHOLD_SECONDS) {
      if (!this.emittedDelayKeys.has(dedupKey)) {
        const eventId = crypto.randomUUID();
        const retrasoMinutos = Math.ceil(event.retrasoSegundos / 60);
        const inserted = await this.repository.tryRegisterDelayAlert({
          vehiculoId: event.vehiculoId,
          tramoId,
          linea: event.linea,
          corredorId: event.corredorId,
          retrasoMinutos,
          eventId,
        });

        this.emittedDelayKeys.add(dedupKey);

        if (inserted) {
          const delayEvent: BusRetrasadoEvent = {
            eventId,
            timestamp: new Date().toISOString(),
            source: 'ms-telemetria',
            vehiculoId: event.vehiculoId,
            linea: event.linea,
            corredorId: event.corredorId,
            conductorId: event.conductorId,
            tramoId,
            proximaParadaId: event.proximaParadaId,
            retrasoMinutos,
            detectadoEn: new Date().toISOString(),
          };
          await this.producer.publish(
            KAFKA_TOPICS.BUS_RETRASADO,
            event.vehiculoId,
            delayEvent,
          );
          delayPublished = true;
        }
      }
    }

    return { saved: true, delayPublished, tramoId };
  }

  async listVehicles(filters?: {
    tipo?: 'BUS' | 'METRO';
    corredorId?: string;
    soloRetrasados?: boolean;
  }) {
    const rows = await this.repository.findLatestVehicles(filters);
    return rows.map((row) => ({
      ...row,
      ...this.computeEtaFromTelemetry(row),
    }));
  }

  async getArrivalsByStop(paradaId: string) {
    const rows = await this.repository.findVehiclesApproachingStop(paradaId);
    const llegadas = rows
      .map((row) => this.computeEtaFromTelemetry(row))
      .sort((a, b) => a.etaSegundos - b.etaSegundos);

    const parada = PARADAS_CATALOGO.find((p) => p.id === paradaId) ?? {
      id: paradaId,
      nombre: `Parada ${paradaId}`,
      zona: 'Metropolitana',
      lat: -16.4957,
      lng: -68.1336,
    };

    return {
      parada,
      calculadoEn: new Date().toISOString(),
      metodo: 'POSICION_Y_VELOCIDAD_REAL_ULTIMO_MINUTO',
      totalProximasLlegadas: llegadas.length,
      llegadas,
    };
  }

  async getStopsSummary() {
    const vehicles = await this.repository.findLatestVehicles();
    const counts = new Map<string, number>();
    for (const v of vehicles) {
      counts.set(v.proximaParadaId, (counts.get(v.proximaParadaId) ?? 0) + 1);
    }

    return PARADAS_CATALOGO.map((p) => ({
      ...p,
      vehiculosEnCamino: counts.get(p.id) ?? 0,
    }));
  }

  async getLiveArrivalsSummaryForRouting() {
    const vehicles = await this.repository.findLatestVehicles({ tipo: 'BUS' });
    const byLineAndStop: Record<
      string,
      {
        linea: string;
        paradaId: string;
        etaMinutos: number;
        velocidadUltimoMinKmh: number;
        retrasoMinutos: number;
      }
    > = {};

    for (const v of vehicles) {
      const calc = this.computeEtaFromTelemetry(v);
      const key = `${calc.linea}:${calc.proximaParadaId}`;
      const existing = byLineAndStop[key];
      if (!existing || calc.etaMinutos < existing.etaMinutos) {
        byLineAndStop[key] = {
          linea: calc.linea,
          paradaId: calc.proximaParadaId,
          etaMinutos: calc.etaMinutos,
          velocidadUltimoMinKmh: calc.velocidadUltimoMinKmh,
          retrasoMinutos: calc.retrasoMinutos,
        };
      }
    }

    return {
      actualizadoEn: new Date().toISOString(),
      fuente: 'ms-telemetria',
      tramosEnVivo: Object.values(byLineAndStop),
    };
  }

  async listDelayAlerts() {
    return this.repository.findRecentDelayAlerts(30);
  }

  async getCompactionInfo() {
    return this.repository.getCompactionStatus();
  }
}
