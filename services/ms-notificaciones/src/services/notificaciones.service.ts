import crypto from 'node:crypto';
import {
  KAFKA_TOPICS,
  type BusReenrutadoEvent,
  type CongestionPrevistaEvent,
  type KafkaEventProducer,
} from '@urbanflow/shared';
import type { Response } from 'express';
import type { Notificacion } from '../entities/Notificacion.entity';
import type { NotificacionesRepository } from '../repositories/notificaciones.repository';
import type { SseHub } from '../sse/sseHub';

const DEFAULT_EPSILON = Number(process.env.DP_EPSILON ?? 1.0);

const ALTERNATIVAS_POR_CORREDOR: Record<string, string> = {
  'COR-01': 'Usar Metro M-01 en Estacion Central o scooter compartido en Plaza Libertad.',
  'COR-02': 'Tomar linea alterna B-04 por Av. Saavedra o bicicleta compartida en Miraflores.',
  'COR-03': 'Combinar Metro M-02 hacia Curva de Holguin y scooter en Obrajes/Calacoto.',
  'COR-04': 'Desvio peatonal/scooter por El Prado hacia Parque Urbano Central.',
  'COR-05': 'Usar linea M-01 en Distrito Financiero o bus B-06 hacia Sopocachi.',
};

export class NotificacionesService {
  constructor(
    private readonly repository: NotificacionesRepository,
    private readonly sseHub: SseHub,
    private readonly producer: KafkaEventProducer,
  ) {}

  registerSseClient(userId: string, res: Response): void {
    this.sseHub.register(userId, res);
  }

  async getOverview() {
    const [viajesActivos, ubicacionesTemporales, zonasAnonimizadas] = await Promise.all([
      this.repository.countActiveTrips(),
      this.repository.countTemporaryLocations(),
      this.repository.findAnonymizedZoneCounts(10),
    ]);

    return {
      service: 'ms-notificaciones',
      hu: 'HU-10',
      owner: 'I4',
      mvp: 'MVP 3',
      dbType: 'postgres',
      dbName: 'urbanflow_notificaciones',
      description:
        'Notificaciones en vivo (SSE) a ciudadanos en viaje activo y conductores re-enrutados, con privacidad diferencial Laplace al cerrar viaje',
      ready: true,
      clientesSseConectados: this.sseHub.getConnectedClientsCount(),
      viajesActivos,
      ubicacionesTemporalesEnCurso: ubicacionesTemporales,
      zonasAnonimizadasRegistradas: zonasAnonimizadas.length,
      epsilonPrivacidad: DEFAULT_EPSILON,
    };
  }

  async getActiveTrip(ciudadanoId: string) {
    const viaje = await this.repository.findActiveTripByUser(ciudadanoId);
    if (!viaje) {
      return {
        viaje: null,
        ubicacionesTemporalesCount: 0,
      };
    }
    const ubicacionesTemporalesCount = await this.repository.countLocationsForTrip(viaje.id);
    return {
      viaje,
      ubicacionesTemporalesCount,
    };
  }

  async startTrip(input: {
    ciudadanoId: string;
    rolUsuario: string;
    linea: string;
    corredorId: string;
    zonaOrigen: string;
    vehiculoId?: string;
    lat?: number;
    lng?: number;
  }) {
    const { viaje, ubicacionesRegistradas } = await this.repository.startActiveTrip(input);

    const bienvenida = await this.repository.createNotificacion({
      viajeId: viaje.id,
      destinatarioId: input.ciudadanoId,
      tipo: 'SISTEMA',
      severidad: 'INFO',
      corredorId: viaje.corredorId,
      linea: viaje.linea,
      titulo: `Viaje activo iniciado (${viaje.linea} · ${viaje.corredorId})`,
      mensaje: `Recibiras alertas en vivo solo para la linea ${viaje.linea} y corredor ${viaje.corredorId}. Tus ubicaciones exactas se eliminaran al cerrar el viaje.`,
      alternativaSugerida: null,
      metadata: { viajeId: viaje.id },
      leida: false,
    });

    this.sseHub.sendToUser(input.ciudadanoId, 'viaje_actualizado', {
      viaje,
      ubicacionesTemporalesCount: ubicacionesRegistradas,
    });
    this.sseHub.sendToUser(input.ciudadanoId, 'notificacion', bienvenida);

    return {
      message: `Viaje activo iniciado en linea ${viaje.linea} (${viaje.corredorId})`,
      viaje,
      ubicacionesTemporalesCount: ubicacionesRegistradas,
    };
  }

  async recordLocation(input: {
    viajeId: string;
    ciudadanoId: string;
    lat: number;
    lng: number;
    zona: string;
  }) {
    const result = await this.repository.recordLocationForActiveTrip(input);
    return {
      message: 'Ubicacion temporal registrada durante viaje activo',
      ubicacionId: result.ubicacion.id,
      zona: result.ubicacion.zona,
      totalUbicacionesViaje: result.totalUbicacionesViaje,
    };
  }

  async finishTrip(viajeId: string, ciudadanoId: string) {
    const summary = await this.repository.closeTripAndAnonymize(
      viajeId,
      ciudadanoId,
      DEFAULT_EPSILON,
    );

    this.sseHub.sendToUser(ciudadanoId, 'viaje_cerrado', {
      viajeId: summary.viaje.id,
      ubicacionesExactasEliminadas: summary.ubicacionesExactasEliminadas,
      zonasAgregadas: summary.zonasAgregadas,
      epsilon: DEFAULT_EPSILON,
    });

    return {
      message: `Viaje cerrado. Se eliminaron ${summary.ubicacionesExactasEliminadas} ubicacion(es) exacta(s) y se actualizaron conteos anonimizados con ruido Laplace (ε=${DEFAULT_EPSILON}).`,
      ...summary,
    };
  }

  async listNotificaciones(destinatarioId: string, limit = 40) {
    const notificaciones = await this.repository.findNotificacionesByUser(destinatarioId, limit);
    return {
      total: notificaciones.length,
      noLeidas: notificaciones.filter((n) => !n.leida).length,
      notificaciones,
    };
  }

  async markAsRead(id: string, destinatarioId: string) {
    const notificacion = await this.repository.markNotificacionAsRead(id, destinatarioId);
    return { notificacion };
  }

  async listAnonymizedZones() {
    const rows = await this.repository.findAnonymizedZoneCounts(30);
    // Exponer unicamente el conteo con ruido Laplace (nunca conteos exactos ni coordenadas)
    return {
      epsilon: DEFAULT_EPSILON,
      notaPrivacidad:
        'Conteos agregados por zona y ventana horaria con ruido Laplace Lap(0, 1/epsilon). Sin ubicaciones exactas ni IDs de usuario.',
      zonas: rows.map((r) => ({
        id: r.id,
        zona: r.zona,
        ventanaHora: r.ventanaHora,
        conteoPrivado: r.conteoPrivado,
        epsilon: r.epsilon,
        actualizadoEn: r.actualizadoEn,
      })),
    };
  }

  /**
   * Consume `bus.reenrutado` y notifica UNICAMENTE a usuarios con viaje activo
   * en ese corredor/linea (y al conductor asignado al bus re-enrutado).
   */
  async handleBusReenrutado(event: BusReenrutadoEvent): Promise<Notificacion[]> {
    const matchingTrips = await this.repository.findMatchingActiveTrips({
      corredorId: event.corredorOrigenId,
      linea: event.linea,
      vehiculoId: event.vehiculoId,
    });

    const notifiedUsers = new Set<string>();
    const created: Notificacion[] = [];

    const alternativa =
      event.rutaNueva.length > 0
        ? `Nueva ruta sugerida: ${event.rutaNueva.join(' → ')}`
        : ALTERNATIVAS_POR_CORREDOR[event.corredorOrigenId] ??
          'Consultar planificador multimodal para rutas alternas.';

    for (const viaje of matchingTrips) {
      if (notifiedUsers.has(viaje.ciudadanoId)) continue;
      notifiedUsers.add(viaje.ciudadanoId);

      const notif = await this.repository.createNotificacion({
        viajeId: viaje.id,
        destinatarioId: viaje.ciudadanoId,
        tipo: 'BUS_REENRUTADO',
        severidad: 'ALTA',
        corredorId: event.corredorOrigenId,
        linea: event.linea,
        titulo: `Desvio activo en ${event.vehiculoId} (Linea ${event.linea})`,
        mensaje: `El bus ${event.vehiculoId} en ${event.corredorOrigenId} fue re-enrutado por ${event.motivo}.`,
        alternativaSugerida: alternativa,
        metadata: {
          reenrutamientoId: event.reenrutamientoId,
          vehiculoId: event.vehiculoId,
          rutaOriginal: event.rutaOriginal,
          rutaNueva: event.rutaNueva,
          latenciaMs: event.latenciaMs,
        },
        eventoOrigenId: event.eventId,
      });

      this.sseHub.sendToUser(viaje.ciudadanoId, 'notificacion', notif);
      created.push(notif);
    }

    // Notificar tambien al conductor asignado si no tenia un viaje manual abierto
    if (event.conductorId && !notifiedUsers.has(event.conductorId)) {
      const notifConductor = await this.repository.createNotificacion({
        viajeId: null,
        destinatarioId: event.conductorId,
        tipo: 'BUS_REENRUTADO',
        severidad: 'CRITICA',
        corredorId: event.corredorOrigenId,
        linea: event.linea,
        titulo: `Instruccion de desvio para ${event.vehiculoId}`,
        mensaje: `Aplicar desvio inmediato desde ${event.corredorOrigenId} por ${event.motivo}.`,
        alternativaSugerida: alternativa,
        metadata: {
          reenrutamientoId: event.reenrutamientoId,
          vehiculoId: event.vehiculoId,
          rutaOriginal: event.rutaOriginal,
          rutaNueva: event.rutaNueva,
          latenciaMs: event.latenciaMs,
        },
        eventoOrigenId: event.eventId,
      });

      this.sseHub.sendToUser(event.conductorId, 'notificacion', notifConductor);
      created.push(notifConductor);
    }

    return created;
  }

  /**
   * Consume `congestion.prevista` y notifica UNICAMENTE a ciudadanos con viaje activo
   * en el corredor afectado.
   */
  async handleCongestionPrevista(event: CongestionPrevistaEvent): Promise<Notificacion[]> {
    const matchingTrips = await this.repository.findMatchingActiveTrips({
      corredorId: event.corredorId,
    });

    const notifiedUsers = new Set<string>();
    const created: Notificacion[] = [];
    const alternativa =
      ALTERNATIVAS_POR_CORREDOR[event.corredorId] ??
      'Considerar trasbordo a Metro o scooter compartido.';

    for (const viaje of matchingTrips) {
      if (notifiedUsers.has(viaje.ciudadanoId)) continue;
      notifiedUsers.add(viaje.ciudadanoId);

      const notif = await this.repository.createNotificacion({
        viajeId: viaje.id,
        destinatarioId: viaje.ciudadanoId,
        tipo: 'CONGESTION_PREVISTA',
        severidad: event.severidad,
        corredorId: event.corredorId,
        linea: viaje.linea,
        titulo: `Congestion ${event.severidad} prevista en ${event.corredorNombre} (+${event.horizonteMinutos} min)`,
        mensaje: `Indice previsto ${Math.round(event.indiceCongestionPrevisto * 100)}% (velocidad actual ${event.velocidadActualKmh} km/h vs historica ${event.velocidadHistoricaKmh} km/h).`,
        alternativaSugerida: alternativa,
        metadata: {
          prediccionId: event.prediccionId,
          indiceCongestionPrevisto: event.indiceCongestionPrevisto,
          velocidadActualKmh: event.velocidadActualKmh,
          velocidadHistoricaKmh: event.velocidadHistoricaKmh,
          horizonteMinutos: event.horizonteMinutos,
        },
        eventoOrigenId: event.eventId,
      });

      this.sseHub.sendToUser(viaje.ciudadanoId, 'notificacion', notif);
      created.push(notif);
    }

    return created;
  }

  /**
   * Publica un evento real en Kafka (bus.reenrutado o congestion.prevista) para probar
   * el flujo completo Kafka -> filtro por ruta/corredor -> PostgreSQL -> SSE en vivo.
   */
  async publishSimulatedAlertToKafka(input: {
    tipo: 'BUS_REENRUTADO' | 'CONGESTION_PREVISTA';
    corredorId: string;
    linea: string;
    vehiculoId: string;
    severidad: 'MEDIA' | 'ALTA' | 'CRITICA';
    motivo?: string;
    actorId: string;
  }) {
    const now = new Date().toISOString();

    if (input.tipo === 'BUS_REENRUTADO') {
      const event: BusReenrutadoEvent = {
        eventId: crypto.randomUUID(),
        timestamp: now,
        source: 'ms-notificaciones-demo',
        reenrutamientoId: `RE-${Date.now()}`,
        vehiculoId: input.vehiculoId,
        linea: input.linea,
        conductorId: input.vehiculoId === 'BUS-01' ? 'usr-conductor-01' : undefined,
        corredorOrigenId: input.corredorId,
        rutaOriginal: ['P01', 'P02', 'P03', 'P05'],
        rutaNueva: ['P01', 'P03', 'P09', 'P10'],
        motivo: input.motivo ?? 'congestion critica detectada en corredor',
        detectadoEn: now,
        publicadoEn: now,
        latenciaMs: 420,
        actor: input.actorId,
      };
      await this.producer.publish(KAFKA_TOPICS.BUS_REENRUTADO, event.corredorOrigenId, event);
      return {
        message: `Evento bus.reenrutado publicado en Kafka para ${event.corredorOrigenId} (${event.linea})`,
        topic: KAFKA_TOPICS.BUS_REENRUTADO,
        event,
      };
    }

    const event: CongestionPrevistaEvent = {
      eventId: crypto.randomUUID(),
      timestamp: now,
      source: 'ms-notificaciones-demo',
      prediccionId: `PRED-${Date.now()}`,
      corredorId: input.corredorId,
      corredorNombre: `Corredor ${input.corredorId}`,
      horizonteMinutos: 30,
      indiceCongestionPrevisto: input.severidad === 'CRITICA' ? 0.91 : 0.78,
      velocidadActualKmh: 11,
      velocidadHistoricaKmh: 28,
      severidad: input.severidad,
    };
    await this.producer.publish(KAFKA_TOPICS.CONGESTION_PREVISTA, event.corredorId, event);
    return {
      message: `Evento congestion.prevista publicado en Kafka para ${event.corredorId}`,
      topic: KAFKA_TOPICS.CONGESTION_PREVISTA,
      event,
    };
  }
}
