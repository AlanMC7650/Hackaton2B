import crypto from 'node:crypto';
import {
  BadRequestError,
  ConflictError,
  encodeNtcipCommand,
  KAFKA_TOPICS,
  NotFoundError,
  NTCIP_MAX_BYTES,
  type BusRetrasadoEvent,
  type EmergenciaDetectadaEvent,
  type KafkaEventProducer,
  type SemaforoAcuseEvent,
  type SemaforoComandoEvent,
} from '@urbanflow/shared';
import type {
  AccionComando,
  ComandoSemaforo,
  PrioridadComando,
} from '../entities/ComandoSemaforo.entity';
import type { Semaforo } from '../entities/Semaforo.entity';
import type {
  ComandosFilter,
  SemaforosFilter,
  SemaforosRepository,
} from '../repositories/semaforos.repository';

export const ACK_TIMEOUT_MS = 3000;

const PRIORITY_RANK: Record<'NORMAL' | 'BUS_RETRASADO' | 'EMERGENCIA', number> = {
  NORMAL: 0,
  BUS_RETRASADO: 1,
  EMERGENCIA: 2,
};

export interface DispatchResult {
  enviados: ComandoSemaforo[];
  omitidosPorPrioridad: Array<{
    semaforoId: string;
    motivo: string;
  }>;
}

export class SemaforosService {
  private readonly pendingTimers = new Map<string, NodeJS.Timeout>();

  constructor(
    private readonly repository: SemaforosRepository,
    private readonly producer: KafkaEventProducer,
  ) {}

  async getOverview() {
    await this.repository.expireOutdatedPriorities();
    await this.repository.markTimedOutCommands(ACK_TIMEOUT_MS);

    const [semaforos, conteoEstados] = await Promise.all([
      this.repository.findSemaforos(),
      this.repository.countComandosByEstado(),
    ]);

    return {
      service: 'ms-semaforos',
      hu: 'HU-07',
      owner: 'I4',
      mvp: 'MVP 2',
      dbType: 'postgres',
      dbName: 'urbanflow_semaforos',
      description:
        'Prioridad semaforica (emergencia > bus retrasado), protocolo NTCIP <= 256 bytes y registro de acuses (timeout 3s)',
      ready: true,
      ntcipMaxBytes: NTCIP_MAX_BYTES,
      ackTimeoutMs: ACK_TIMEOUT_MS,
      totalSemaforos: semaforos.length,
      semaforosEnEmergencia: semaforos.filter((s) => s.modoPrioridad === 'EMERGENCIA').length,
      semaforosEnPrioridadBus: semaforos.filter((s) => s.modoPrioridad === 'BUS_RETRASADO')
        .length,
      comandosPorEstado: conteoEstados,
    };
  }

  async listSemaforos(filter: SemaforosFilter) {
    await this.repository.expireOutdatedPriorities();
    await this.repository.markTimedOutCommands(ACK_TIMEOUT_MS);

    const semaforos = await this.repository.findSemaforos(filter);
    const conteoEstados = await this.repository.countComandosByEstado();

    return {
      resumen: {
        total: semaforos.length,
        normal: semaforos.filter((s) => s.modoPrioridad === 'NORMAL').length,
        busRetrasado: semaforos.filter((s) => s.modoPrioridad === 'BUS_RETRASADO').length,
        emergencia: semaforos.filter((s) => s.modoPrioridad === 'EMERGENCIA').length,
        comandosPorEstado: conteoEstados,
        ntcipMaxBytes: NTCIP_MAX_BYTES,
        ackTimeoutMs: ACK_TIMEOUT_MS,
      },
      semaforos,
    };
  }

  async listComandos(filter: ComandosFilter) {
    await this.repository.markTimedOutCommands(ACK_TIMEOUT_MS);
    const comandos = await this.repository.findRecentComandos(filter);
    return {
      total: comandos.length,
      ntcipMaxBytes: NTCIP_MAX_BYTES,
      ackTimeoutMs: ACK_TIMEOUT_MS,
      comandos,
    };
  }

  async normalizarSemaforo(semaforoId: string) {
    const existing = await this.repository.findSemaforoById(semaforoId);
    if (!existing) {
      throw new NotFoundError(`Semaforo ${semaforoId} no encontrado`);
    }
    const updated = await this.repository.updateSemaforoState(semaforoId, {
      modoPrioridad: 'NORMAL',
      prioridadHasta: null,
      faseActual: 'ROJO',
    });
    return {
      message: `Semaforo ${semaforoId} restaurado a operacion NORMAL`,
      semaforo: updated,
    };
  }

  async dispatchManualCommand(input: {
    semaforoId?: string;
    corredorId?: string;
    prioridad: PrioridadComando;
    accion?: AccionComando;
    duracionSegundos?: number;
    actorId?: string;
  }): Promise<DispatchResult> {
    await this.repository.expireOutdatedPriorities();

    let targets: Semaforo[] = [];
    if (input.semaforoId) {
      const sem = await this.repository.findSemaforoById(input.semaforoId);
      if (!sem) {
        throw new NotFoundError(`Semaforo ${input.semaforoId} no encontrado`);
      }
      targets = [sem];
    } else if (input.corredorId) {
      targets = await this.repository.findSemaforosByCorredor(input.corredorId);
      if (targets.length === 0) {
        throw new NotFoundError(
          `No existen semaforos registrados para el corredor ${input.corredorId}`,
        );
      }
    } else {
      throw new BadRequestError('Debe indicar semaforoId o corredorId');
    }

    const accion: AccionComando =
      input.accion ??
      (input.prioridad === 'EMERGENCIA' ? 'CAMBIO_INMEDIATO_VERDE' : 'EXTENDER_VERDE');
    const duracionSegundos =
      input.duracionSegundos ?? (input.prioridad === 'EMERGENCIA' ? 45 : 25);

    const result = await this.dispatchToTargets(targets, {
      prioridad: input.prioridad,
      accion,
      duracionSegundos,
      origenTipo: 'MANUAL_OPERADOR',
      origenEventoId: input.actorId ? `manual:${input.actorId}:${Date.now()}` : null,
    });

    if (result.enviados.length === 0 && result.omitidosPorPrioridad.length > 0) {
      throw new ConflictError(
        'No se puede aplicar prioridad BUS_RETRASADO: los semaforos tienen prioridad EMERGENCIA activa',
        { omitidosPorPrioridad: result.omitidosPorPrioridad },
      );
    }

    return result;
  }

  async handleBusRetrasado(event: BusRetrasadoEvent): Promise<DispatchResult> {
    await this.repository.expireOutdatedPriorities();
    const candidates = await this.repository.findSemaforosByCorredor(
      event.corredorId,
      event.proximaParadaId,
    );

    // Prioriza hasta 2 semaforos proximos en el corredor del bus retrasado
    const targets = candidates.slice(0, 2);
    if (targets.length === 0) {
      return { enviados: [], omitidosPorPrioridad: [] };
    }

    return this.dispatchToTargets(targets, {
      prioridad: 'BUS_RETRASADO',
      accion: 'EXTENDER_VERDE',
      duracionSegundos: 25,
      origenTipo: 'BUS_RETRASADO',
      origenEventoId: event.eventId,
    });
  }

  async handleEmergenciaDetectada(event: EmergenciaDetectadaEvent): Promise<DispatchResult> {
    await this.repository.expireOutdatedPriorities();
    const candidates = await this.repository.findSemaforosByCorredor(event.corredorId);

    // Ordenar por cercania euclidiana a la emergencia y despejar todo el corredor (hasta 3 semaforos)
    const sorted = [...candidates].sort((a, b) => {
      const da = Math.hypot(a.lat - event.lat, a.lng - event.lng);
      const db = Math.hypot(b.lat - event.lat, b.lng - event.lng);
      return da - db;
    });
    const targets = sorted.slice(0, 3);
    if (targets.length === 0) {
      return { enviados: [], omitidosPorPrioridad: [] };
    }

    return this.dispatchToTargets(targets, {
      prioridad: 'EMERGENCIA',
      accion: 'CAMBIO_INMEDIATO_VERDE',
      duracionSegundos: 45,
      origenTipo: `EMERGENCIA_${event.tipoEmergencia}`,
      origenEventoId: event.eventId,
    });
  }

  async handleSemaforoAcuse(event: SemaforoAcuseEvent): Promise<void> {
    const comando = await this.repository.findComandoByIdOrShortCode(event.comandoId);
    if (!comando) {
      console.warn(`[ms-semaforos] Acuse recibido para comando desconocido: ${event.comandoId}`);
      return;
    }

    this.clearPendingTimer(comando.id);

    const acuseDate = event.recibidoEn ? new Date(event.recibidoEn) : new Date();
    await this.repository.recordAcuse(comando.id, {
      estado: event.estado,
      motivoAcuse: event.motivo ?? (event.estado === 'ACEPTADO' ? 'OK NTCIP' : 'Rechazado'),
      bytesRecibidos: event.bytesRecibidos,
      acuseRecibidoEn: acuseDate,
    });

    if (event.estado === 'ACEPTADO') {
      const sem = await this.repository.findSemaforoById(comando.semaforoId);
      if (sem) {
        const currentRank = this.getActivePriorityRank(sem);
        const incomingRank = PRIORITY_RANK[comando.prioridad];
        if (incomingRank >= currentRank) {
          await this.repository.updateSemaforoState(comando.semaforoId, {
            faseActual: 'VERDE',
            modoPrioridad: comando.prioridad,
            prioridadHasta: new Date(Date.now() + comando.duracionSegundos * 1000),
            ultimoComandoId: comando.id,
          });
        }
      }
    }
  }

  private getActivePriorityRank(semaforo: Semaforo): number {
    if (
      semaforo.modoPrioridad !== 'NORMAL' &&
      semaforo.prioridadHasta &&
      semaforo.prioridadHasta.getTime() > Date.now()
    ) {
      return PRIORITY_RANK[semaforo.modoPrioridad];
    }
    return PRIORITY_RANK.NORMAL;
  }

  private async dispatchToTargets(
    targets: Semaforo[],
    opts: {
      prioridad: PrioridadComando;
      accion: AccionComando;
      duracionSegundos: number;
      origenTipo: string;
      origenEventoId: string | null;
    },
  ): Promise<DispatchResult> {
    const enviados: ComandoSemaforo[] = [];
    const omitidosPorPrioridad: Array<{ semaforoId: string; motivo: string }> = [];

    for (const semaforo of targets) {
      const currentRank = this.getActivePriorityRank(semaforo);
      const incomingRank = PRIORITY_RANK[opts.prioridad];

      // Regla CA-02: EMERGENCIA tiene prioridad estricta sobre BUS_RETRASADO
      if (incomingRank < currentRank) {
        omitidosPorPrioridad.push({
          semaforoId: semaforo.id,
          motivo: `Semaforo ${semaforo.id} bajo prioridad ${semaforo.modoPrioridad} hasta ${semaforo.prioridadHasta?.toISOString()}`,
        });
        continue;
      }

      const codigoCorto = `C${crypto.randomBytes(4).toString('hex')}`;
      const nowEpoch = Math.floor(Date.now() / 1000);

      // Codificacion NTCIP compacta verificada estrictamente <= 256 bytes UTF-8
      const { payload: payloadCompacto, bytes } = encodeNtcipCommand({
        c: codigoCorto,
        s: semaforo.id,
        p: opts.prioridad === 'EMERGENCIA' ? 'E' : 'B',
        a: opts.accion === 'CAMBIO_INMEDIATO_VERDE' ? 'CV' : 'EV',
        d: opts.duracionSegundos,
        t: nowEpoch,
      });

      const comando = await this.repository.createComando({
        codigoCorto,
        semaforoId: semaforo.id,
        corredorId: semaforo.corredorId,
        prioridad: opts.prioridad,
        accion: opts.accion,
        duracionSegundos: opts.duracionSegundos,
        origenTipo: opts.origenTipo,
        origenEventoId: opts.origenEventoId,
        payloadCompacto,
        bytes,
        estado: 'ENVIADO',
        enviadoEn: new Date(),
      });

      // Reservar prioridad en el semaforo de inmediato si es EMERGENCIA (preempt sobre BUS_RETRASADO)
      if (opts.prioridad === 'EMERGENCIA') {
        await this.repository.updateSemaforoState(semaforo.id, {
          faseActual: 'VERDE',
          modoPrioridad: 'EMERGENCIA',
          prioridadHasta: new Date(Date.now() + opts.duracionSegundos * 1000),
          ultimoComandoId: comando.id,
        });
      }

      const kafkaEvent: SemaforoComandoEvent = {
        eventId: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        source: 'ms-semaforos',
        comandoId: comando.id,
        semaforoId: semaforo.id,
        corredorId: semaforo.corredorId,
        prioridad: opts.prioridad,
        accion: opts.accion,
        duracionSegundos: opts.duracionSegundos,
        payloadCompacto,
        bytes,
      };

      try {
        await this.producer.publish(KAFKA_TOPICS.SEMAFORO_COMANDO, semaforo.id, kafkaEvent);
        this.scheduleAckTimeout(comando.id, semaforo.id);
      } catch (err) {
        await this.repository.markComandoAsFailedIfPending(
          comando.id,
          `Error publicando en Kafka: ${err instanceof Error ? err.message : 'desconocido'}`,
        );
      }

      enviados.push(comando);
    }

    return { enviados, omitidosPorPrioridad };
  }

  private scheduleAckTimeout(comandoId: string, semaforoId: string): void {
    this.clearPendingTimer(comandoId);
    const timer = setTimeout(() => {
      this.pendingTimers.delete(comandoId);
      void this.handleAckTimeout(comandoId, semaforoId);
    }, ACK_TIMEOUT_MS);
    this.pendingTimers.set(comandoId, timer);
  }

  private clearPendingTimer(comandoId: string): void {
    const existing = this.pendingTimers.get(comandoId);
    if (existing) {
      clearTimeout(existing);
      this.pendingTimers.delete(comandoId);
    }
  }

  private async handleAckTimeout(comandoId: string, semaforoId: string): Promise<void> {
    try {
      const marked = await this.repository.markComandoAsFailedIfPending(
        comandoId,
        `Timeout: sin acuse NTCIP en ${ACK_TIMEOUT_MS} ms`,
      );
      if (marked) {
        console.warn(
          `[ms-semaforos] Comando ${comandoId} para ${semaforoId} marcado como FALLIDO (timeout 3s)`,
        );
      }
    } catch (error) {
      console.error(`[ms-semaforos] Error aplicando timeout para ${comandoId}:`, error);
    }
  }
}
