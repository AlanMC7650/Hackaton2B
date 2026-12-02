import crypto from 'node:crypto';
import {
  KAFKA_TOPICS,
  type KafkaEventProducer,
  type VehiculoPosicionEvent,
} from '@urbanflow/shared';

interface StopCoord {
  id: string;
  lat: number;
  lng: number;
}

interface SimVehicle {
  vehiculoId: string;
  tipo: 'BUS' | 'METRO';
  linea: string;
  corredorId: string;
  conductorId?: string;
  ruta: StopCoord[];
  segmentIndex: number;
  progress: number; // 0..1 along current segment
  lat: number;
  lng: number;
  velocidadKmh: number;
  retrasoSegundos: number;
  ocupacionPorcentaje: number;
}

const STOP_COORDS: Record<string, StopCoord> = {
  P01: { id: 'P01', lat: -16.475, lng: -68.14 },
  P02: { id: 'P02', lat: -16.481, lng: -68.136 },
  P03: { id: 'P03', lat: -16.489, lng: -68.135 },
  P05: { id: 'P05', lat: -16.4957, lng: -68.1336 },
  P06: { id: 'P06', lat: -16.501, lng: -68.13 },
  P07: { id: 'P07', lat: -16.5045, lng: -68.122 },
  P09: { id: 'P09', lat: -16.508, lng: -68.129 },
  P10: { id: 'P10', lat: -16.511, lng: -68.128 },
  P15: { id: 'P15', lat: -16.507, lng: -68.118 },
  P16: { id: 'P16', lat: -16.52, lng: -68.113 },
  P18: { id: 'P18', lat: -16.531, lng: -68.101 },
  P20: { id: 'P20', lat: -16.5415, lng: -68.081 },
};

const CORRIDOR_ROUTES: Array<{
  corredorId: string;
  lineaBus: string;
  lineaMetro: string;
  stops: string[];
}> = [
  { corredorId: 'COR-01', lineaBus: 'B-01', lineaMetro: 'M-01', stops: ['P01', 'P02', 'P03', 'P05', 'P06', 'P05', 'P03', 'P02'] },
  { corredorId: 'COR-02', lineaBus: 'B-02', lineaMetro: 'M-01', stops: ['P03', 'P06', 'P07', 'P15', 'P16', 'P15', 'P07', 'P06'] },
  { corredorId: 'COR-03', lineaBus: 'B-03', lineaMetro: 'M-02', stops: ['P10', 'P16', 'P18', 'P20', 'P18', 'P16'] },
  { corredorId: 'COR-04', lineaBus: 'B-04', lineaMetro: 'M-01', stops: ['P05', 'P06', 'P09', 'P10', 'P09', 'P06'] },
  { corredorId: 'COR-05', lineaBus: 'B-05', lineaMetro: 'M-02', stops: ['P01', 'P03', 'P05', 'P09', 'P10', 'P16', 'P10', 'P09', 'P05', 'P03'] },
];

function haversineMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export class GpsSimulatorService {
  private readonly fleet: SimVehicle[] = [];
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly producer: KafkaEventProducer) {
    for (let i = 1; i <= 20; i += 1) {
      const routeDef = CORRIDOR_ROUTES[(i - 1) % CORRIDOR_ROUTES.length];
      const ruta = routeDef.stops.map((id) => STOP_COORDS[id]);
      const segIdx = i % ruta.length;
      const start = ruta[segIdx];
      this.fleet.push({
        vehiculoId: `BUS-${String(i).padStart(2, '0')}`,
        tipo: 'BUS',
        linea: routeDef.lineaBus,
        corredorId: routeDef.corredorId,
        conductorId:
          i === 1
            ? 'usr-conductor-01'
            : `usr-conductor-${String(i).padStart(2, '0')}`,
        ruta,
        segmentIndex: segIdx,
        progress: (i * 0.23) % 1,
        lat: start.lat,
        lng: start.lng,
        velocidadKmh: 22 + (i % 10),
        retrasoSegundos: 0,
        ocupacionPorcentaje: 40 + ((i * 7) % 50),
      });
    }

    for (let i = 1; i <= 5; i += 1) {
      const routeDef = CORRIDOR_ROUTES[(i - 1) % CORRIDOR_ROUTES.length];
      const ruta = routeDef.stops.map((id) => STOP_COORDS[id]);
      const segIdx = (i * 2) % ruta.length;
      const start = ruta[segIdx];
      this.fleet.push({
        vehiculoId: `METRO-${String(i).padStart(2, '0')}`,
        tipo: 'METRO',
        linea: routeDef.lineaMetro,
        corredorId: routeDef.corredorId,
        ruta,
        segmentIndex: segIdx,
        progress: (i * 0.31) % 1,
        lat: start.lat,
        lng: start.lng,
        velocidadKmh: 40 + (i % 8),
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
    vehicle.velocidadKmh = Math.max(7, Math.round(vehicle.velocidadKmh * 0.4));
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
    await this.producer.publish(
      KAFKA_TOPICS.EMERGENCIA_DETECTADA,
      event.corredorId,
      event,
    );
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
      const from = v.ruta[v.segmentIndex];
      const nextIdx = (v.segmentIndex + 1) % v.ruta.length;
      const to = v.ruta[nextIdx];

      const step = v.tipo === 'METRO' ? 0.14 : v.retrasoSegundos > 300 ? 0.04 : 0.09;
      v.progress += step;
      if (v.progress >= 1) {
        v.progress = v.progress - 1;
        v.segmentIndex = nextIdx;
      }

      const curFrom = v.ruta[v.segmentIndex];
      const curTo = v.ruta[(v.segmentIndex + 1) % v.ruta.length];
      v.lat = curFrom.lat + (curTo.lat - curFrom.lat) * v.progress;
      v.lng = curFrom.lng + (curTo.lng - curFrom.lng) * v.progress;

      const remainingMeters = Math.max(
        40,
        Math.round(haversineMeters({ lat: v.lat, lng: v.lng }, curTo)),
      );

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
        velocidadKmh: Number(
          Math.max(5, v.velocidadKmh + (Math.random() - 0.5) * 2).toFixed(1),
        ),
        proximaParadaId: curTo.id,
        distanciaProximaParadaM: remainingMeters,
        retrasoSegundos: v.retrasoSegundos,
        ocupacionPorcentaje: v.ocupacionPorcentaje,
      };

      void from;
      void to;

      try {
        await this.producer.publish(
          KAFKA_TOPICS.VEHICULO_POSICION,
          v.vehiculoId,
          event,
        );
      } catch (err) {
        console.error(`[GpsSimulator] Failed publishing for ${v.vehiculoId}:`, err);
      }
    }
  }
}
