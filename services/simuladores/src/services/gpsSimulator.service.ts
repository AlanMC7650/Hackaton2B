import crypto from 'node:crypto';
import {
  CORREDORES,
  distanciaMetros,
  getParada,
  KAFKA_TOPICS,
  LINEAS,
  type EmergenciaDetectadaEvent,
  type KafkaEventProducer,
  type LineaCatalogo,
  type VehiculoPosicionEvent,
} from '@urbanflow/shared';

/**
 * Factor de aceleracion del tiempo simulado: con 5, cada tick de 2 s reales
 * avanza 10 s de recorrido. Asi un tramo entre paradas dura ~15-30 s en la demo.
 */
const FACTOR_TIEMPO = Number(process.env.SIM_FACTOR_TIEMPO ?? 5);

/** Cuantos segundos de retraso suma cada tick mientras un bus esta frenado a la fuerza. */
const RETRASO_POR_TICK_FORZADO_S = 60;
/** Cuantos segundos de retraso suma cada tick un vehiculo en un corredor en hora pico. */
const RETRASO_POR_TICK_HORA_PICO_S = 15;
const FACTOR_VELOCIDAD_HORA_PICO = 0.35;
const FACTOR_VELOCIDAD_FORZADO = 0.3;

export interface SimVehicle {
  vehiculoId: string;
  tipo: 'BUS' | 'METRO';
  linea: string;
  corredorId: string;
  conductorId?: string;
  paradas: string[];
  /** Indice de la parada de la que salio en el recorrido. */
  tramoIndex: number;
  /** +1 hacia el final del recorrido, -1 de regreso. */
  sentido: 1 | -1;
  /** Fraccion recorrida del tramo actual, de 0 a 1. */
  progreso: number;
  lat: number;
  lng: number;
  velocidadNominalKmh: number;
  velocidadKmh: number;
  retrasoSegundos: number;
  /** Retraso objetivo forzado desde el endpoint de demo; null si no hay. */
  retrasoObjetivoSegundos: number | null;
  ocupacionPorcentaje: number;
}

export class GpsSimulatorService {
  private readonly fleet: SimVehicle[] = [];
  private readonly corredoresHoraPico = new Set<string>();
  private timer: NodeJS.Timeout | null = null;
  private ticks = 0;
  private ultimoTickEn: string | null = null;
  private publicacionesFallidas = 0;

  constructor(private readonly producer: KafkaEventProducer) {
    const buses = LINEAS.filter((l) => l.tipo === 'BUS');
    const metros = LINEAS.filter((l) => l.tipo === 'METRO');

    // 20 buses repartidos en las lineas de bus (4 por linea con 5 lineas).
    for (let i = 0; i < 20; i += 1) {
      const linea = buses[i % buses.length];
      const n = i + 1;
      this.fleet.push(
        this.crearVehiculo(linea, `BUS-${String(n).padStart(2, '0')}`, Math.floor(i / buses.length), {
          conductorId: `usr-conductor-${String(n).padStart(2, '0')}`,
        }),
      );
    }

    // 5 trenes de metro repartidos en las lineas de metro.
    for (let i = 0; i < 5; i += 1) {
      const linea = metros[i % metros.length];
      this.fleet.push(
        this.crearVehiculo(linea, `METRO-${String(i + 1).padStart(2, '0')}`, Math.floor(i / metros.length)),
      );
    }
  }

  private crearVehiculo(
    linea: LineaCatalogo,
    vehiculoId: string,
    posicionEnLinea: number,
    extra: { conductorId?: string } = {},
  ): SimVehicle {
    const tramos = linea.paradas.length - 1;
    // Distribuye los vehiculos de una misma linea a lo largo del recorrido.
    const tramoIndex = (posicionEnLinea * 2) % tramos;
    const sentido: 1 | -1 = posicionEnLinea % 2 === 0 ? 1 : -1;
    const v: SimVehicle = {
      vehiculoId,
      tipo: linea.tipo,
      linea: linea.id,
      corredorId: linea.corredorId,
      conductorId: extra.conductorId,
      paradas: linea.paradas,
      tramoIndex: sentido === 1 ? tramoIndex : tramoIndex + 1,
      sentido,
      progreso: (posicionEnLinea * 0.37) % 1,
      lat: 0,
      lng: 0,
      velocidadNominalKmh: linea.velocidadNominalKmh,
      velocidadKmh: linea.velocidadNominalKmh,
      retrasoSegundos: 0,
      retrasoObjetivoSegundos: null,
      ocupacionPorcentaje: 35 + ((vehiculoId.charCodeAt(vehiculoId.length - 1) * 7) % 55),
    };
    this.actualizarCoordenadas(v);
    return v;
  }

  getFleet(): SimVehicle[] {
    return this.fleet;
  }

  getEstado() {
    return {
      activo: this.timer !== null,
      ticks: this.ticks,
      ultimoTickEn: this.ultimoTickEn,
      publicacionesFallidas: this.publicacionesFallidas,
      factorTiempo: FACTOR_TIEMPO,
      corredoresHoraPico: [...this.corredoresHoraPico],
    };
  }

  /** Frena el vehiculo hasta que acumule `retrasoMinutos` de retraso (HU-02 CA-02). */
  forceDelay(vehiculoId: string, retrasoMinutos: number): SimVehicle | null {
    const vehicle = this.fleet.find((v) => v.vehiculoId === vehiculoId);
    if (!vehicle) return null;
    vehicle.retrasoObjetivoSegundos = Math.round(retrasoMinutos * 60);
    return vehicle;
  }

  /** Devuelve todos los vehiculos a su horario (util para repetir la demo). */
  resetDelays(): void {
    for (const v of this.fleet) {
      v.retrasoSegundos = 0;
      v.retrasoObjetivoSegundos = null;
    }
    this.corredoresHoraPico.clear();
  }

  setHoraPico(corredorId: string, activo: boolean): string[] {
    if (!CORREDORES.some((c) => c.id === corredorId)) {
      throw new Error(`Corredor ${corredorId} no existe`);
    }
    if (activo) this.corredoresHoraPico.add(corredorId);
    else this.corredoresHoraPico.delete(corredorId);
    return [...this.corredoresHoraPico];
  }

  async publishEmergency(input: {
    tipoEmergencia: 'AMBULANCIA' | 'BOMBEROS' | 'POLICIA';
    corredorId: string;
    lat?: number;
    lng?: number;
  }): Promise<EmergenciaDetectadaEvent> {
    // Si no mandan coordenadas, se ubica junto a una parada de una linea del corredor.
    let { lat, lng } = input;
    if (lat === undefined || lng === undefined) {
      const linea = LINEAS.find((l) => l.corredorId === input.corredorId) ?? LINEAS[0];
      const parada = getParada(linea.paradas[Math.floor(linea.paradas.length / 2)]);
      lat = Number(((parada?.lat ?? -16.4957) + 0.0004).toFixed(6));
      lng = Number(((parada?.lng ?? -68.1336) - 0.0004).toFixed(6));
    }

    const event: EmergenciaDetectadaEvent = {
      eventId: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      source: 'simuladores',
      emergenciaId: `EMG-${Date.now()}`,
      tipoEmergencia: input.tipoEmergencia,
      corredorId: input.corredorId,
      lat,
      lng,
      prioridad: 1,
    };
    await this.producer.publish(KAFKA_TOPICS.EMERGENCIA_DETECTADA, event.emergenciaId, event);
    return event;
  }

  start(intervalMs = 2000): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.tick(intervalMs);
    }, intervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private avanzar(v: SimVehicle, segundosSimulados: number): void {
    const horaPico = this.corredoresHoraPico.has(v.corredorId);
    const forzado =
      v.retrasoObjetivoSegundos !== null && v.retrasoSegundos < v.retrasoObjetivoSegundos;

    // Velocidad: nominal con algo de ruido, reducida si hay hora pico o retraso forzado.
    let factor = 0.9 + Math.random() * 0.2;
    if (horaPico) factor *= FACTOR_VELOCIDAD_HORA_PICO;
    if (forzado) factor *= FACTOR_VELOCIDAD_FORZADO;
    v.velocidadKmh = Math.max(3, Math.round(v.velocidadNominalKmh * factor * 10) / 10);

    // Retraso respecto al horario.
    if (forzado) {
      v.retrasoSegundos = Math.min(
        v.retrasoObjetivoSegundos as number,
        v.retrasoSegundos + RETRASO_POR_TICK_FORZADO_S,
      );
      if (v.retrasoSegundos >= (v.retrasoObjetivoSegundos as number)) {
        v.retrasoObjetivoSegundos = null;
      }
    } else if (horaPico) {
      v.retrasoSegundos += RETRASO_POR_TICK_HORA_PICO_S;
    } else if (v.retrasoSegundos > 0 && v.retrasoObjetivoSegundos === null && Math.random() < 0.1) {
      // Recupera algo de tiempo de vez en cuando, sin bajar de golpe.
      v.retrasoSegundos = Math.max(0, v.retrasoSegundos - 5);
    }

    // Movimiento sobre el tramo actual.
    let metros = (v.velocidadKmh * 1000 * segundosSimulados) / 3600;
    while (metros > 0) {
      const { desde, hasta } = this.paradasDelTramo(v);
      const largo = Math.max(1, distanciaMetros(desde.lat, desde.lng, hasta.lat, hasta.lng));
      const restante = (1 - v.progreso) * largo;
      if (metros < restante) {
        v.progreso += metros / largo;
        metros = 0;
      } else {
        metros -= restante;
        this.pasarAlSiguienteTramo(v);
        // Cambia levemente la ocupacion al pasar por una parada.
        v.ocupacionPorcentaje = Math.min(
          100,
          Math.max(5, v.ocupacionPorcentaje + Math.round((Math.random() - 0.5) * 20)),
        );
      }
    }
    this.actualizarCoordenadas(v);
  }

  private paradasDelTramo(v: SimVehicle) {
    const desde = getParada(v.paradas[v.tramoIndex]);
    const hasta = getParada(v.paradas[v.tramoIndex + v.sentido]);
    if (!desde || !hasta) {
      throw new Error(`Recorrido invalido para ${v.vehiculoId}`);
    }
    return { desde, hasta };
  }

  private pasarAlSiguienteTramo(v: SimVehicle): void {
    v.tramoIndex += v.sentido;
    v.progreso = 0;
    const siguiente = v.tramoIndex + v.sentido;
    if (siguiente < 0 || siguiente >= v.paradas.length) {
      // Llego a la terminal: da la vuelta.
      v.sentido = v.sentido === 1 ? -1 : 1;
    }
  }

  private actualizarCoordenadas(v: SimVehicle): void {
    const { desde, hasta } = this.paradasDelTramo(v);
    v.lat = desde.lat + (hasta.lat - desde.lat) * v.progreso;
    v.lng = desde.lng + (hasta.lng - desde.lng) * v.progreso;
  }

  private async tick(intervalMs: number): Promise<void> {
    const now = new Date().toISOString();
    const segundosSimulados = (intervalMs / 1000) * FACTOR_TIEMPO;
    this.ticks += 1;
    this.ultimoTickEn = now;

    const envios = this.fleet.map(async (v) => {
      this.avanzar(v, segundosSimulados);
      const { hasta } = this.paradasDelTramo(v);

      const event: VehiculoPosicionEvent = {
        eventId: crypto.randomUUID(),
        timestamp: now,
        source: 'simuladores',
        vehiculoId: v.vehiculoId,
        tipo: v.tipo,
        linea: v.linea,
        corredorId: v.corredorId,
        conductorId: v.conductorId,
        lat: Number(v.lat.toFixed(6)),
        lng: Number(v.lng.toFixed(6)),
        velocidadKmh: v.velocidadKmh,
        proximaParadaId: hasta.id,
        distanciaProximaParadaM: Math.round(distanciaMetros(v.lat, v.lng, hasta.lat, hasta.lng)),
        retrasoSegundos: v.retrasoSegundos,
        ocupacionPorcentaje: v.ocupacionPorcentaje,
      };

      try {
        await this.producer.publish(KAFKA_TOPICS.VEHICULO_POSICION, v.vehiculoId, event);
      } catch (err) {
        this.publicacionesFallidas += 1;
        if (this.publicacionesFallidas % 50 === 1) {
          console.error(`[GpsSimulator] Fallo publicando ${v.vehiculoId}:`, (err as Error).message);
        }
      }
    });

    await Promise.all(envios);
  }
}
