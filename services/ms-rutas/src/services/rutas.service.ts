import { NotFoundError } from '@urbanflow/shared';
import { runIdempotentNeo4jSeed } from '../config/seed';
import type {
  CriterioRuta,
  ModoTransporte,
  OpcionRuta,
  PlanificacionResult,
  TramoRel,
} from '../models/rutas.model';
import type {
  GraphEdgeRecord,
  RutasRepository,
} from '../repositories/rutas.repository';

// Urban private car baseline emission factor (grams CO2 per km)
const CAR_CO2_GRAMS_PER_KM = 192;

interface LiveTelemetryArrival {
  linea: string;
  paradaId: string;
  etaMinutos: number;
  velocidadUltimoMinKmh: number;
  retrasoMinutos: number;
}

export class RutasService {
  private readonly telemetriaUrl =
    process.env.MS_TELEMETRIA_URL ?? 'http://localhost:3001';

  constructor(private readonly repository: RutasRepository) {}

  async getOverview() {
    const summary = await this.repository.countGraphSummary();
    return {
      service: 'ms-rutas',
      hu: 'HU-04',
      owner: 'I2',
      mvp: 'MVP 1',
      dbType: 'neo4j',
      dbName: 'neo4j',
      ready: true,
      ...summary,
    };
  }

  async listParadas(zona?: string) {
    return this.repository.findAllParadas(zona);
  }

  async reseed() {
    return runIdempotentNeo4jSeed();
  }

  async planificarRuta(
    origenId: string,
    destinoId: string,
  ): Promise<PlanificacionResult> {
    const { paradas, edges } = await this.repository.fetchFullDirectedGraph();

    const origen = paradas.get(origenId);
    if (!origen) {
      throw new NotFoundError(`Parada de origen '${origenId}' no encontrada`);
    }
    const destino = paradas.get(destinoId);
    if (!destino) {
      throw new NotFoundError(`Parada de destino '${destinoId}' no encontrada`);
    }

    // CA-04: fetch live bus arrivals from ms-telemetria when available
    const liveMap = await this.fetchLiveTelemetryMap();
    const telemetriaEnVivoDisponible = liveMap.size > 0;

    // Enrich graph edges with live telemetry wait/delay adjustments on BUS legs
    const enrichedEdges: TramoRel[] = edges.map((edge) =>
      this.applyLiveTelemetry(edge, liveMap),
    );

    const adjacency = new Map<string, TramoRel[]>();
    for (const edge of enrichedEdges) {
      const list = adjacency.get(edge.desdeId) ?? [];
      list.push(edge);
      adjacency.set(edge.desdeId, list);
    }

    const fastestPath = this.dijkstra(adjacency, origenId, destinoId, (e) =>
      e.tiempoMin + e.costo * 0.001,
    );
    const cheapestPath = this.dijkstra(adjacency, origenId, destinoId, (e) =>
      e.costo + e.tiempoMin * 0.001,
    );
    const cleanestPath = this.dijkstra(adjacency, origenId, destinoId, (e) =>
      e.co2Gramos + e.tiempoMin * 0.05,
    );

    if (!fastestPath || !cheapestPath || !cleanestPath) {
      throw new NotFoundError(
        `No existe una ruta conectada entre ${origen.nombre} (${origenId}) y ${destino.nombre} (${destinoId})`,
      );
    }

    const opciones: OpcionRuta[] = [
      this.buildOption('MAS_RAPIDA', 'Mas rapida', fastestPath),
      this.buildOption('MAS_BARATA', 'Mas barata', cheapestPath),
      this.buildOption('MENOS_CO2', 'Menos CO2', cleanestPath),
    ];

    return {
      origen,
      destino,
      telemetriaEnVivoDisponible,
      calculadoEn: new Date().toISOString(),
      opciones,
    };
  }

  private async fetchLiveTelemetryMap(): Promise<Map<string, LiveTelemetryArrival>> {
    const map = new Map<string, LiveTelemetryArrival>();
    try {
      const response = await fetch(`${this.telemetriaUrl}/llegadas-resumen`, {
        signal: AbortSignal.timeout(1500),
      });
      if (!response.ok) return map;
      const body = (await response.json()) as {
        tramosEnVivo?: LiveTelemetryArrival[];
      };
      for (const item of body.tramosEnVivo ?? []) {
        map.set(`${item.linea}:${item.paradaId}`, item);
        // Also index by line as fallback if stop matches corridor
        if (!map.has(`LINEA:${item.linea}`)) {
          map.set(`LINEA:${item.linea}`, item);
        }
      }
    } catch {
      // Graceful fallback to graph base durations when ms-telemetria is unreachable
    }
    return map;
  }

  private applyLiveTelemetry(
    edge: GraphEdgeRecord,
    liveMap: Map<string, LiveTelemetryArrival>,
  ): TramoRel {
    if (edge.modo === 'BUS') {
      const exact = liveMap.get(`${edge.linea}:${edge.desdeId}`);
      const byLine = liveMap.get(`LINEA:${edge.linea}`);
      const live = exact ?? byLine;

      if (live) {
        const esperaReal = Math.min(15, Number(live.etaMinutos.toFixed(1)));
        const factorVelocidad =
          live.velocidadUltimoMinKmh > 0
            ? Math.max(0.75, Math.min(2.2, 22 / live.velocidadUltimoMinKmh))
            : 1;
        const tiempoAjustado = Number(
          (edge.tiempoMin * factorVelocidad + esperaReal * 0.35).toFixed(1),
        );

        return {
          ...edge,
          tiempoBaseMin: edge.tiempoMin,
          tiempoMin: tiempoAjustado,
          esperaTelemetriaMin: esperaReal,
          tiempoRealTelemetria: true,
        };
      }
    }

    return {
      ...edge,
      tiempoBaseMin: edge.tiempoMin,
      esperaTelemetriaMin: 0,
      tiempoRealTelemetria: false,
    };
  }

  private dijkstra(
    adjacency: Map<string, TramoRel[]>,
    startId: string,
    endId: string,
    weightFn: (edge: TramoRel) => number,
  ): TramoRel[] | null {
    const dist = new Map<string, number>();
    const prevEdge = new Map<string, TramoRel>();
    const visited = new Set<string>();

    dist.set(startId, 0);

    while (true) {
      let current: string | null = null;
      let bestDist = Infinity;

      for (const [nodeId, d] of dist.entries()) {
        if (!visited.has(nodeId) && d < bestDist) {
          bestDist = d;
          current = nodeId;
        }
      }

      if (!current) break;
      if (current === endId) break;
      visited.add(current);

      const neighbors = adjacency.get(current) ?? [];
      for (const edge of neighbors) {
        if (visited.has(edge.hastaId)) continue;
        const candidate = bestDist + Math.max(0.0001, weightFn(edge));
        if (candidate < (dist.get(edge.hastaId) ?? Infinity)) {
          dist.set(edge.hastaId, candidate);
          prevEdge.set(edge.hastaId, edge);
        }
      }
    }

    if (!prevEdge.has(endId)) return null;

    const path: TramoRel[] = [];
    let cursor = endId;
    while (cursor !== startId) {
      const edge = prevEdge.get(cursor);
      if (!edge) return null;
      path.unshift(edge);
      cursor = edge.desdeId;
    }
    return path;
  }

  private buildOption(
    criterio: CriterioRuta,
    etiqueta: string,
    tramos: TramoRel[],
  ): OpcionRuta {
    const tiempoTotalMin = Number(
      tramos.reduce((acc, t) => acc + t.tiempoMin, 0).toFixed(1),
    );
    const costoTotal = Number(
      tramos.reduce((acc, t) => acc + t.costo, 0).toFixed(2),
    );
    const co2TotalGramos = Math.round(
      tramos.reduce((acc, t) => acc + t.co2Gramos, 0),
    );
    const distanciaTotalKm = Number(
      tramos.reduce((acc, t) => acc + t.distanciaKm, 0).toFixed(2),
    );

    const co2AutoReferenciaGramos = Math.round(
      distanciaTotalKm * CAR_CO2_GRAMS_PER_KM,
    );
    const co2EvitadoVsAutoGramos = Math.max(
      0,
      co2AutoReferenciaGramos - co2TotalGramos,
    );
    const porcentajeCo2Evitado =
      co2AutoReferenciaGramos > 0
        ? Math.round((co2EvitadoVsAutoGramos / co2AutoReferenciaGramos) * 100)
        : 0;

    const modosUsados = Array.from(
      new Set<ModoTransporte>(tramos.map((t) => t.modo)),
    );
    const usaTelemetriaEnVivo = tramos.some((t) => t.tiempoRealTelemetria);

    return {
      criterio,
      etiqueta,
      tramos,
      modosUsados,
      tiempoTotalMin,
      costoTotal,
      co2TotalGramos,
      co2AutoReferenciaGramos,
      co2EvitadoVsAutoGramos,
      porcentajeCo2Evitado,
      distanciaTotalKm,
      usaTelemetriaEnVivo,
    };
  }
}
