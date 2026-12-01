import crypto from 'node:crypto';
import {
  KAFKA_TOPICS,
  type KafkaEventProducer,
  type VehiculoPosicionEvent,
} from '@urbanflow/shared';

interface SimVehicle {
  vehiculoId: string;
  tipo: 'BUS' | 'METRO';
  linea: string;
  corredorId: string;
  conductorId?: string;
  paradas: string[];
  paradaIndex: number;
  lat: number;
  lng: number;
  velocidadKmh: number;
  retrasoSegundos: number;
  ocupacionPorcentaje: number;
}

const CORREDORES = ['COR-01', 'COR-02', 'COR-03', 'COR-04', 'COR-05'];
const PARADAS = ['P01', 'P02', 'P03', 'P05', 'P06', 'P09', 'P10', 'P16', 'P18', 'P20'];

export class GpsSimulatorService {
  private readonly fleet: SimVehicle[] = [];
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly producer: KafkaEventProducer) {
    for (let i = 1; i <= 20; i += 1) {
      const idx = (i - 1) % CORREDORES.length;
      this.fleet.push({
        vehiculoId: `BUS-${String(i).padStart(2, '0')}`,
        tipo: 'BUS',
        linea: `B-0${idx + 1}`,
        corredorId: CORREDORES[idx],
        conductorId: i === 1 ? 'usr-conductor-01' : `usr-conductor-${String(i).padStart(2, '0')}`,
        paradas: PARADAS,
        paradaIndex: i % PARADAS.length,
        lat: -16.49 - idx * 0.006,
        lng: -68.13 + idx * 0.004,
        velocidadKmh: 24 + (i % 10),
        retrasoSegundos: 0,
        ocupacionPorcentaje: 40 + ((i * 7) % 50),
      });
    }

    for (let i = 1; i <= 5; i += 1) {
      const idx = (i - 1) % CORREDORES.length;
      this.fleet.push({
        vehiculoId: `METRO-${String(i).padStart(2, '0')}`,
        tipo: 'METRO',
        linea: `M-0${(i % 2) + 1}`,
        corredorId: CORREDORES[idx],
        paradas: PARADAS,
        paradaIndex: (i * 2) % PARADAS.length,
        lat: -16.495 - i * 0.004,
        lng: -68.132 + i * 0.003,
        velocidadKmh: 42 + (i % 8),
        retrasoSegundos: 0,
        ocupacionPorcentaje: 55 + ((i * 9) % 40),
      });
    }
  }

  getFleet(): SimVehicle[] {
    return this.fleet;
  }

  forceDelay(vehiculoId: string, retrasoMinutos: number): SimVehicle | null {
    const vehicle = this.fleet.find((v) => v.vehiculoId === vehiculoId);
    if (!vehicle) return null;
    vehicle.retrasoSegundos = retrasoMinutos * 60;
    vehicle.velocidadKmh = Math.max(6, Math.round(vehicle.velocidadKmh * 0.4));
    return vehicle;
  }

  async publishEmergency(input: {
    tipoEmergencia: 'AMBULANCIA' | 'BOMBEROS' | 'POLICIA';
    corredorId: string;
    lat: number;
    lng: number;
  }) {
    const event = {
      eventId: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      source: 'simuladores',
      emergenciaId: `EMG-${Date.now()}`,
      tipoEmergencia: input.tipoEmergencia,
      corredorId: input.corredorId,
      lat: input.lat,
      lng: input.lng,
      prioridad: 1,
    };
    await this.producer.publish(KAFKA_TOPICS.EMERGENCIA_DETECTADA, event.corredorId, event);
    return event;
  }

  start(intervalMs = 2000): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.tick();
    }, intervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private async tick(): Promise<void> {
    const now = new Date().toISOString();
    for (const v of this.fleet) {
      v.lat += (Math.random() - 0.5) * 0.0008;
      v.lng += (Math.random() - 0.5) * 0.0008;
      v.paradaIndex = (v.paradaIndex + 1) % v.paradas.length;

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
        proximaParadaId: v.paradas[v.paradaIndex],
        distanciaProximaParadaM: 150 + Math.round(Math.random() * 850),
        retrasoSegundos: v.retrasoSegundos,
        ocupacionPorcentaje: v.ocupacionPorcentaje,
      };

      try {
        await this.producer.publish(KAFKA_TOPICS.VEHICULO_POSICION, v.vehiculoId, event);
      } catch (err) {
        console.error(`[GpsSimulator] Failed publishing for ${v.vehiculoId}:`, err);
      }
    }
  }
}
