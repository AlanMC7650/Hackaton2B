import crypto from 'node:crypto';
import {
  getUtf8ByteLength,
  KAFKA_TOPICS,
  NTCIP_MAX_BYTES,
  SEMAFOROS,
  type KafkaEventConsumer,
  type KafkaEventProducer,
  type SemaforoAcuseEvent,
  type SemaforoComandoEvent,
} from '@urbanflow/shared';

/** Probabilidad de que el controlador no responda, para probar el timeout de 3 s de la HU-07. */
const PROBABILIDAD_SIN_ACUSE = Number(process.env.NTCIP_PROB_SIN_ACUSE ?? 0.05);
const LATENCIA_MIN_MS = 200;
const LATENCIA_MAX_MS = 800;

export type ModoSemaforo = 'NORMAL' | 'PRIORIDAD_BUS' | 'PRIORIDAD_EMERGENCIA';

export interface EstadoSemaforo {
  semaforoId: string;
  interseccion: string;
  corredorId: string;
  paradaId: string;
  lat: number;
  lng: number;
  modo: ModoSemaforo;
  fase: 'VERDE' | 'AMARILLO' | 'ROJO';
  prioridadHasta: string | null;
  ultimoComandoId: string | null;
  comandosRecibidos: number;
  comandosRechazados: number;
}

export interface RegistroNtcip {
  comandoId: string;
  semaforoId: string;
  bytes: number;
  resultado: 'ACEPTADO' | 'RECHAZADO' | 'SIN_ACUSE';
  motivo?: string;
  latenciaMs: number | null;
  recibidoEn: string;
}

export class NtcipSimulatorService {
  private readonly recentAcks: SemaforoAcuseEvent[] = [];
  private readonly registro: RegistroNtcip[] = [];
  private readonly estados = new Map<string, EstadoSemaforo>();
  private ciclo: NodeJS.Timeout | null = null;

  constructor(
    private readonly consumer: KafkaEventConsumer,
    private readonly producer: KafkaEventProducer,
  ) {
    SEMAFOROS.forEach((s, i) => {
      this.estados.set(s.id, {
        semaforoId: s.id,
        interseccion: s.interseccion,
        corredorId: s.corredorId,
        paradaId: s.paradaId,
        lat: s.lat,
        lng: s.lng,
        modo: 'NORMAL',
        fase: i % 2 === 0 ? 'VERDE' : 'ROJO',
        prioridadHasta: null,
        ultimoComandoId: null,
        comandosRecibidos: 0,
        comandosRechazados: 0,
      });
    });
  }

  getRecentAcks(): SemaforoAcuseEvent[] {
    return this.recentAcks;
  }

  getRegistro(): RegistroNtcip[] {
    return this.registro;
  }

  getEstados(): EstadoSemaforo[] {
    this.vencerPrioridades();
    return [...this.estados.values()];
  }

  async start(): Promise<void> {
    // Ciclo normal de fases para que el estado no se vea congelado en la demo.
    if (!this.ciclo) this.ciclo = setInterval(() => this.cicloNormal(), 5000);

    await this.consumer.subscribe([KAFKA_TOPICS.SEMAFORO_COMANDO], async (comando) => {
      // No bloquea el consumidor: cada comando responde con su propia latencia.
      void this.procesarComando(comando);
    });
  }

  /**
   * Procesa un comando como lo haria el controlador legacy:
   * valida 256 bytes, responde con latencia de red 4G y a veces no responde.
   */
  async procesarComando(comando: SemaforoComandoEvent): Promise<void> {
    const recibidoEn = new Date();
    const actualBytes = getUtf8ByteLength(comando.payloadCompacto ?? '');
    const valido = actualBytes <= NTCIP_MAX_BYTES;
    const estado = this.estados.get(comando.semaforoId);

    if (estado) estado.comandosRecibidos += 1;

    if (Math.random() < PROBABILIDAD_SIN_ACUSE) {
      this.registrar({
        comandoId: comando.comandoId,
        semaforoId: comando.semaforoId,
        bytes: actualBytes,
        resultado: 'SIN_ACUSE',
        motivo: 'Controlador sin respuesta (perdida en red 4G)',
        latenciaMs: null,
        recibidoEn: recibidoEn.toISOString(),
      });
      return;
    }

    const latenciaMs =
      LATENCIA_MIN_MS + Math.round(Math.random() * (LATENCIA_MAX_MS - LATENCIA_MIN_MS));
    await new Promise((r) => setTimeout(r, latenciaMs));

    let aceptado = valido && Boolean(estado);
    let motivo: string;
    if (!valido) {
      motivo = 'EXCEDE_256_BYTES';
    } else if (!estado) {
      motivo = 'SEMAFORO_DESCONOCIDO';
    } else {
      motivo = 'OK';
    }

    if (aceptado && estado) {
      const modo: ModoSemaforo =
        comando.prioridad === 'EMERGENCIA' ? 'PRIORIDAD_EMERGENCIA' : 'PRIORIDAD_BUS';
      // Una prioridad de bus no pisa una emergencia vigente.
      this.vencerPrioridades();
      if (estado.modo === 'PRIORIDAD_EMERGENCIA' && modo === 'PRIORIDAD_BUS') {
        aceptado = false;
        motivo = 'EMERGENCIA_EN_CURSO';
      } else {
        estado.modo = modo;
        estado.fase = 'VERDE';
        estado.prioridadHasta = new Date(
          Date.now() + Math.max(1, comando.duracionSegundos) * 1000,
        ).toISOString();
        estado.ultimoComandoId = comando.comandoId;
      }
    }
    if (!aceptado && estado) estado.comandosRechazados += 1;

    const acuse: SemaforoAcuseEvent = {
      eventId: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      source: 'simulador-ntcip',
      comandoId: comando.comandoId,
      semaforoId: comando.semaforoId,
      estado: aceptado ? 'ACEPTADO' : 'RECHAZADO',
      motivo,
      bytesRecibidos: actualBytes,
      recibidoEn: recibidoEn.toISOString(),
    };

    this.recentAcks.unshift(acuse);
    if (this.recentAcks.length > 50) this.recentAcks.pop();
    this.registrar({
      comandoId: comando.comandoId,
      semaforoId: comando.semaforoId,
      bytes: actualBytes,
      resultado: acuse.estado,
      motivo,
      latenciaMs,
      recibidoEn: recibidoEn.toISOString(),
    });

    try {
      await this.producer.publish(KAFKA_TOPICS.SEMAFORO_ACUSE, comando.semaforoId, acuse);
    } catch (err) {
      console.error('[NtcipSimulator] No se pudo publicar el acuse:', (err as Error).message);
    }
  }

  private registrar(r: RegistroNtcip): void {
    this.registro.unshift(r);
    if (this.registro.length > 100) this.registro.pop();
  }

  private vencerPrioridades(): void {
    const ahora = Date.now();
    for (const e of this.estados.values()) {
      if (e.prioridadHasta && Date.parse(e.prioridadHasta) <= ahora) {
        e.modo = 'NORMAL';
        e.prioridadHasta = null;
      }
    }
  }

  private cicloNormal(): void {
    this.vencerPrioridades();
    for (const e of this.estados.values()) {
      if (e.modo !== 'NORMAL') continue;
      e.fase = e.fase === 'VERDE' ? 'AMARILLO' : e.fase === 'AMARILLO' ? 'ROJO' : 'VERDE';
    }
  }
}
