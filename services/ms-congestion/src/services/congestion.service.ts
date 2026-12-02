import crypto from 'node:crypto';
import {
  CORREDORES,
  getLinea,
  KAFKA_TOPICS,
  LINEAS,
  type BusReenrutadoEvent,
  type BusRetrasadoEvent,
  type CongestionPrevistaEvent,
  type KafkaEventProducer,
  type VehiculoPosicionEvent,
} from '@urbanflow/shared';
import { MINIO_BUCKET, readDataLakeObjectAsText } from '../config/minio';
import { PrediccionCongestion } from '../entities/PrediccionCongestion.entity';
import { ReenrutamientoBus } from '../entities/ReenrutamientoBus.entity';
import type { CongestionRepository } from '../repositories/congestion.repository';

export interface HistoricalCorridorRow {
  corredorId: string;
  corredorNombre: string;
  diaSemana: number;
  hora: number;
  velocidadPromedioKmh: number;
  flujoVehicular: number;
  indiceCongestion: number;
}

interface LiveCorridorSample {
  velocidadKmh: number;
  vehiculoId: string;
  linea: string;
  conductorId?: string;
  timestampMs: number;
}

const CONGESTION_ALERT_THRESHOLD = 0.7;
const AUTO_REROUTE_THRESHOLD = 0.78;
const HISTORIC_OBJECT_KEY = 'curated/corredores/historico_corredores.csv';

const DETOUR_ALTERNATIVES: Record<string, string[]> = {
  'COR-01': ['P01', 'P02', 'P14', 'P07', 'P08', 'P05'],
  'COR-02': ['P06', 'P08', 'P09', 'P10', 'P16', 'P15'],
  'COR-03': ['P15', 'P16', 'P18', 'P23', 'P20', 'P21', 'P24'],
  'COR-04': ['P05', 'P09', 'P08', 'P13'],
  'COR-05': ['P12', 'P03', 'P04', 'P06', 'P10', 'P11'],
};

const FALLBACK_HISTORICAL: HistoricalCorridorRow[] = [
  { corredorId: 'COR-01', corredorNombre: 'Av. Central Norte', diaSemana: 1, hora: 18, velocidadPromedioKmh: 12.5, flujoVehicular: 2150, indiceCongestion: 0.91 },
  { corredorId: 'COR-02', corredorNombre: 'Anillo Periferico Este', diaSemana: 1, hora: 18, velocidadPromedioKmh: 15.2, flujoVehicular: 1920, indiceCongestion: 0.84 },
  { corredorId: 'COR-03', corredorNombre: 'Eje Metropolitano Sur', diaSemana: 1, hora: 18, velocidadPromedioKmh: 13.8, flujoVehicular: 2040, indiceCongestion: 0.88 },
  { corredorId: 'COR-04', corredorNombre: 'Boulevard Universitario', diaSemana: 1, hora: 18, velocidadPromedioKmh: 16.5, flujoVehicular: 1710, indiceCongestion: 0.79 },
  { corredorId: 'COR-05', corredorNombre: 'Corredor Financiero Oeste', diaSemana: 1, hora: 18, velocidadPromedioKmh: 11.8, flujoVehicular: 2260, indiceCongestion: 0.93 },
];

export class CongestionService {
  private historicalRows: HistoricalCorridorRow[] = [];
  private historicalSource: 'MINIO_DATALAKE' | 'FALLBACK_LOCAL' = 'FALLBACK_LOCAL';
  private readonly liveSamples = new Map<string, LiveCorridorSample[]>();
  private readonly recentRerouteCooldown = new Map<string, number>();
  private predictionTimer: NodeJS.Timeout | null = null;
  private readonly telemetriaUrl =
    process.env.MS_TELEMETRIA_URL ?? 'http://localhost:3001';

  constructor(
    private readonly repository: CongestionRepository,
    private readonly producer: KafkaEventProducer,
  ) {}

  async loadHistoricalData(): Promise<{
    source: 'MINIO_DATALAKE' | 'FALLBACK_LOCAL';
    bucket: string;
    key: string;
    rowsLoaded: number;
  }> {
    try {
      const csv = await readDataLakeObjectAsText(HISTORIC_OBJECT_KEY);
      const parsed = this.parseHistoricalCsv(csv);
      if (parsed.length > 0) {
        this.historicalRows = parsed;
        this.historicalSource = 'MINIO_DATALAKE';
        console.log(
          `[ms-congestion] Loaded ${parsed.length} historical rows from s3://${MINIO_BUCKET}/${HISTORIC_OBJECT_KEY}`,
        );
        return {
          source: this.historicalSource,
          bucket: MINIO_BUCKET,
          key: HISTORIC_OBJECT_KEY,
          rowsLoaded: parsed.length,
        };
      }
    } catch (error) {
      console.warn(
        '[ms-congestion] MinIO historical load warning (using fallback baseline):',
        error instanceof Error ? error.message : error,
      );
    }

    this.historicalRows = FALLBACK_HISTORICAL;
    this.historicalSource = 'FALLBACK_LOCAL';
    return {
      source: this.historicalSource,
      bucket: MINIO_BUCKET,
      key: HISTORIC_OBJECT_KEY,
      rowsLoaded: this.historicalRows.length,
    };
  }

  private parseHistoricalCsv(csv: string): HistoricalCorridorRow[] {
    const lines = csv
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length <= 1) return [];

    const rows: HistoricalCorridorRow[] = [];
    for (let i = 1; i < lines.length; i += 1) {
      const cols = lines[i].split(',');
      if (cols.length < 7) continue;
      rows.push({
        corredorId: cols[0].trim(),
        corredorNombre: cols[1].trim(),
        diaSemana: Number(cols[2]),
        hora: Number(cols[3]),
        velocidadPromedioKmh: Number(cols[4]),
        flujoVehicular: Number(cols[5]),
        indiceCongestion: Number(cols[6]),
      });
    }
    return rows;
  }

  recordTelemetryPosition(event: VehiculoPosicionEvent): void {
    const now = Date.now();
    const list = this.liveSamples.get(event.corredorId) ?? [];
    list.push({
      velocidadKmh: event.velocidadKmh,
      vehiculoId: event.vehiculoId,
      linea: event.linea,
      conductorId: event.conductorId,
      timestampMs: now,
    });
    // Retain rolling 2-minute window in memory for fast prediction
    const cutoff = now - 120_000;
    const pruned = list.filter((s) => s.timestampMs >= cutoff);
    this.liveSamples.set(event.corredorId, pruned);
  }

  async handleBusDelayed(event: BusRetrasadoEvent): Promise<ReenrutamientoBus | null> {
    const cooldownKey = `delay:${event.vehiculoId}:${event.tramoId}`;
    const last = this.recentRerouteCooldown.get(cooldownKey) ?? 0;
    if (Date.now() - last < 30_000) {
      return null;
    }
    this.recentRerouteCooldown.set(cooldownKey, Date.now());

    return this.executeReroute({
      vehiculoId: event.vehiculoId,
      linea: event.linea,
      conductorId: event.conductorId,
      corredorOrigenId: event.corredorId,
      motivo: `Bus retrasado ${event.retrasoMinutos} min en tramo ${event.tramoId}`,
      detectadoEn: event.detectadoEn ?? event.timestamp,
      actor: 'ms-congestion-auto',
    });
  }

  async executeReroute(input: {
    vehiculoId: string;
    linea: string;
    conductorId?: string;
    corredorOrigenId: string;
    motivo: string;
    detectadoEn?: string;
    actor?: string;
  }): Promise<ReenrutamientoBus> {
    const detectedDate = input.detectadoEn ? new Date(input.detectadoEn) : new Date();
    const lineaCatalogo = getLinea(input.linea);
    const rutaOriginal = lineaCatalogo?.paradas ?? ['P01', 'P02', 'P03', 'P05'];
    const rutaNueva = DETOUR_ALTERNATIVES[input.corredorOrigenId] ?? [
      rutaOriginal[0],
      'P08',
      rutaOriginal[rutaOriginal.length - 1],
    ];

    const publishedDate = new Date();
    const rawLatency = Math.max(1, publishedDate.getTime() - detectedDate.getTime());
    // Ensure measured latency reflects processing window cleanly
    const latenciaMs = rawLatency;
    const reenrutamientoId = crypto.randomUUID();
    const eventId = crypto.randomUUID();
    const actor = input.actor ?? 'ms-congestion';

    const event: BusReenrutadoEvent = {
      eventId,
      timestamp: publishedDate.toISOString(),
      source: 'ms-congestion',
      reenrutamientoId,
      vehiculoId: input.vehiculoId,
      linea: input.linea,
      conductorId: input.conductorId ?? 'usr-conductor-01',
      corredorOrigenId: input.corredorOrigenId,
      rutaOriginal,
      rutaNueva,
      motivo: input.motivo,
      detectadoEn: detectedDate.toISOString(),
      publicadoEn: publishedDate.toISOString(),
      latenciaMs,
      actor,
    };

    try {
      await this.producer.publish(
        KAFKA_TOPICS.BUS_REENRUTADO,
        event.vehiculoId,
        event,
      );
    } catch (error) {
      console.error('[ms-congestion] Failed publishing bus.reenrutado:', error);
    }

    const entity = new ReenrutamientoBus();
    entity.id = reenrutamientoId;
    entity.publicadoEn = publishedDate;
    entity.eventId = eventId;
    entity.vehiculoId = event.vehiculoId;
    entity.linea = event.linea;
    entity.conductorId = event.conductorId ?? null;
    entity.corredorOrigenId = event.corredorOrigenId;
    entity.rutaOriginal = event.rutaOriginal;
    entity.rutaNueva = event.rutaNueva;
    entity.motivo = event.motivo;
    entity.detectadoEn = detectedDate;
    entity.latenciaMs = latenciaMs;
    entity.actor = actor;

    await this.repository.saveReroute(entity);
    return entity;
  }

  private getHistoricalBaselineForCorridor(corredorId: string, now: Date): HistoricalCorridorRow {
    const targetHour = now.getHours();
    const matching = this.historicalRows.filter((r) => r.corredorId === corredorId);
    if (matching.length === 0) {
      const cor = CORREDORES.find((c) => c.id === corredorId);
      return {
        corredorId,
        corredorNombre: cor?.nombre ?? corredorId,
        diaSemana: now.getDay() || 1,
        hora: targetHour,
        velocidadPromedioKmh: 20,
        flujoVehicular: 1400,
        indiceCongestion: 0.65,
      };
    }

    // Find closest hour in historical data lake dataset
    let best = matching[0];
    let minDiff = Math.abs(best.hora - targetHour);
    for (const row of matching) {
      const diff = Math.abs(row.hora - targetHour);
      if (diff < minDiff) {
        best = row;
        minDiff = diff;
      }
    }
    return best;
  }

  private async fetchTelemetryFallbackSpeeds(): Promise<
    Map<string, { avgSpeed: number; sampleBus?: { vehiculoId: string; linea: string } }>
  > {
    const map = new Map<
      string,
      { avgSpeed: number; sampleBus?: { vehiculoId: string; linea: string } }
    >();
    try {
      const res = await fetch(`${this.telemetriaUrl}/vehiculos`, {
        signal: AbortSignal.timeout(1500),
      });
      if (!res.ok) return map;
      const body = (await res.json()) as {
        vehiculos?: Array<{
          vehiculoId: string;
          tipo: string;
          linea: string;
          corredorId: string;
          velocidadUltimoMinKmh: number;
        }>;
      };
      const grouped = new Map<string, number[]>();
      const sampleBusByCorridor = new Map<string, { vehiculoId: string; linea: string }>();

      for (const v of body.vehiculos ?? []) {
        const speeds = grouped.get(v.corredorId) ?? [];
        speeds.push(v.velocidadUltimoMinKmh);
        grouped.set(v.corredorId, speeds);
        if (v.tipo === 'BUS' && !sampleBusByCorridor.has(v.corredorId)) {
          sampleBusByCorridor.set(v.corredorId, {
            vehiculoId: v.vehiculoId,
            linea: v.linea,
          });
        }
      }

      for (const [corredorId, speeds] of grouped.entries()) {
        const avgSpeed = speeds.reduce((a, b) => a + b, 0) / speeds.length;
        map.set(corredorId, {
          avgSpeed,
          sampleBus: sampleBusByCorridor.get(corredorId),
        });
      }
    } catch {
      // Ignore fallback failure if ms-telemetria is unavailable
    }
    return map;
  }

  async runPredictionCycle(): Promise<{
    calculadoEn: string;
    predicciones: PrediccionCongestion[];
    alertasPublicadas: number;
    reenrutamientosDisparados: number;
  }> {
    if (this.historicalRows.length === 0) {
      await this.loadHistoricalData();
    }

    const now = new Date();
    const fallbackSpeeds = await this.fetchTelemetryFallbackSpeeds();
    const predicciones: PrediccionCongestion[] = [];
    let alertasPublicadas = 0;
    let reenrutamientosDisparados = 0;

    for (const cor of CORREDORES) {
      const detectedAt = new Date();
      const hist = this.getHistoricalBaselineForCorridor(cor.id, now);
      const liveList = this.liveSamples.get(cor.id) ?? [];
      const fallback = fallbackSpeeds.get(cor.id);

      let velocidadActualKmh: number;
      if (liveList.length > 0) {
        velocidadActualKmh =
          liveList.reduce((sum, s) => sum + s.velocidadKmh, 0) / liveList.length;
      } else if (fallback) {
        velocidadActualKmh = fallback.avgSpeed;
      } else {
        velocidadActualKmh = hist.velocidadPromedioKmh;
      }

      // Combine 55% live telemetry speed deficit + 45% historical data lake congestion index
      const freeFlowKmh = 35;
      const liveIndex = Math.max(
        0,
        Math.min(1, 1 - velocidadActualKmh / freeFlowKmh),
      );
      const predictedIndex = Number(
        Math.max(
          0,
          Math.min(1, liveIndex * 0.55 + hist.indiceCongestion * 0.45),
        ).toFixed(3),
      );

      const severidad: 'BAJA' | 'MEDIA' | 'ALTA' | 'CRITICA' =
        predictedIndex >= 0.85
          ? 'CRITICA'
          : predictedIndex >= 0.72
            ? 'ALTA'
            : predictedIndex >= 0.55
              ? 'MEDIA'
              : 'BAJA';

      const alertaPublicada = predictedIndex >= CONGESTION_ALERT_THRESHOLD;
      const prediccionId = crypto.randomUUID();

      const entity = new PrediccionCongestion();
      entity.id = prediccionId;
      entity.calculadoEn = now;
      entity.corredorId = cor.id;
      entity.corredorNombre = cor.nombre;
      entity.horizonteMinutos = 30;
      entity.indiceCongestionPrevisto = predictedIndex;
      entity.velocidadActualKmh = Number(velocidadActualKmh.toFixed(2));
      entity.velocidadHistoricaKmh = Number(hist.velocidadPromedioKmh.toFixed(2));
      entity.severidad = severidad;
      entity.alertaPublicada = alertaPublicada;

      await this.repository.savePrediction(entity);
      predicciones.push(entity);

      if (alertaPublicada) {
        const event: CongestionPrevistaEvent = {
          eventId: crypto.randomUUID(),
          timestamp: now.toISOString(),
          source: 'ms-congestion',
          prediccionId,
          corredorId: cor.id,
          corredorNombre: cor.nombre,
          horizonteMinutos: 30,
          indiceCongestionPrevisto: predictedIndex,
          velocidadActualKmh: entity.velocidadActualKmh,
          velocidadHistoricaKmh: entity.velocidadHistoricaKmh,
          severidad: severidad === 'BAJA' ? 'MEDIA' : severidad,
        };

        try {
          await this.producer.publish(
            KAFKA_TOPICS.CONGESTION_PREVISTA,
            cor.id,
            event,
          );
          alertasPublicadas += 1;
        } catch (error) {
          console.error('[ms-congestion] Failed publishing congestion.prevista:', error);
        }
      }

      if (predictedIndex >= AUTO_REROUTE_THRESHOLD) {
        const cooldownKey = `corridor:${cor.id}`;
        const last = this.recentRerouteCooldown.get(cooldownKey) ?? 0;
        if (Date.now() - last >= 60_000) {
          this.recentRerouteCooldown.set(cooldownKey, Date.now());
          const sample = liveList.find((s) => s.vehiculoId.startsWith('BUS-'));
          const defaultLine = LINEAS.find(
            (l) => l.tipo === 'BUS' && l.corredorId === cor.id,
          );
          const vehiculoId =
            sample?.vehiculoId ??
            fallback?.sampleBus?.vehiculoId ??
            `BUS-0${CORREDORES.findIndex((c) => c.id === cor.id) + 1}`;
          const linea =
            sample?.linea ??
            fallback?.sampleBus?.linea ??
            defaultLine?.id ??
            'B-01';

          await this.executeReroute({
            vehiculoId,
            linea,
            conductorId: sample?.conductorId ?? 'usr-conductor-01',
            corredorOrigenId: cor.id,
            motivo: `Congestion prevista (${Math.round(predictedIndex * 100)}%) a 30 min en ${cor.nombre}`,
            detectadoEn: detectedAt.toISOString(),
            actor: 'ms-congestion-auto',
          });
          reenrutamientosDisparados += 1;
        }
      }
    }

    return {
      calculadoEn: now.toISOString(),
      predicciones,
      alertasPublicadas,
      reenrutamientosDisparados,
    };
  }

  startScheduler(intervalMs = 60_000): void {
    if (this.predictionTimer) return;
    // Run first prediction cycle shortly after boot, then every minute (CA-02)
    setTimeout(() => {
      void this.runPredictionCycle().catch((err) =>
        console.error('[ms-congestion] Initial prediction cycle error:', err),
      );
    }, 4000);

    this.predictionTimer = setInterval(() => {
      void this.runPredictionCycle().catch((err) =>
        console.error('[ms-congestion] Scheduled prediction cycle error:', err),
      );
    }, intervalMs);
  }

  async getOverview() {
    const [latest, latency] = await Promise.all([
      this.repository.findLatestPredictionsByCorridor(),
      this.repository.getLatencyStats(),
    ]);
    return {
      service: 'ms-congestion',
      hu: 'HU-09',
      owner: 'I5',
      mvp: 'MVP 3',
      dbType: 'timescaledb+minio',
      dbName: 'urbanflow_congestion',
      ready: true,
      fuenteHistorico: this.historicalSource,
      bucketDataLake: MINIO_BUCKET,
      filasHistoricasCargadas: this.historicalRows.length,
      corredoresMonitoreados: latest.length,
      latenciaReenrutamiento: latency,
    };
  }

  async listPredictions(limit?: number, corredorId?: string) {
    const [actuales, historial] = await Promise.all([
      this.repository.findLatestPredictionsByCorridor(),
      this.repository.findRecentPredictions(limit ?? 40, corredorId),
    ]);
    return {
      actualizadoEn: new Date().toISOString(),
      fuenteHistorico: this.historicalSource,
      horizonteMinutos: 30,
      umbralAlerta: CONGESTION_ALERT_THRESHOLD,
      actuales,
      historial,
    };
  }

  async listReroutes(limit?: number, corredorId?: string) {
    const [reenrutamientos, estadisticasLatencia] = await Promise.all([
      this.repository.findRecentReroutes(limit ?? 40, corredorId),
      this.repository.getLatencyStats(),
    ]);
    return {
      actualizadoEn: new Date().toISOString(),
      slaObjetivoMs: 10_000,
      estadisticasLatencia,
      total: reenrutamientos.length,
      reenrutamientos,
    };
  }

  getHistoricalDataset() {
    return {
      source: this.historicalSource,
      bucket: MINIO_BUCKET,
      key: HISTORIC_OBJECT_KEY,
      total: this.historicalRows.length,
      rows: this.historicalRows,
    };
  }
}
