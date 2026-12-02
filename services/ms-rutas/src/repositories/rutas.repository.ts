import { getNeo4jDriver, initDataSource } from '../config/data-source';
import type { ModoTransporte, ParadaNode } from '../models/rutas.model';

export interface GraphEdgeRecord {
  desdeId: string;
  desdeNombre: string;
  hastaId: string;
  hastaNombre: string;
  modo: ModoTransporte;
  linea: string;
  corredorId: string;
  tiempoMin: number;
  costo: number;
  co2Gramos: number;
  distanciaKm: number;
}

function toNum(val: unknown): number {
  if (typeof val === 'number') return val;
  if (val && typeof (val as { toNumber?: () => number }).toNumber === 'function') {
    return (val as { toNumber: () => number }).toNumber();
  }
  return Number(val ?? 0);
}

export class RutasRepository {
  async countGraphSummary(): Promise<{
    paradas: number;
    tramos: number;
    modos: string[];
  }> {
    await initDataSource();
    const session = getNeo4jDriver().session();
    try {
      const paradasRes = await session.run('MATCH (p:Parada) RETURN count(p) AS total');
      const tramosRes = await session.run(
        'MATCH ()-[r:CONECTA]->() RETURN count(r) AS total, collect(DISTINCT r.modo) AS modos',
      );
      return {
        paradas: toNum(paradasRes.records[0]?.get('total')),
        tramos: toNum(tramosRes.records[0]?.get('total')),
        modos: (tramosRes.records[0]?.get('modos') as string[]) ?? [],
      };
    } finally {
      await session.close();
    }
  }

  async findAllParadas(zona?: string): Promise<ParadaNode[]> {
    await initDataSource();
    const session = getNeo4jDriver().session();
    try {
      const cypher = zona
        ? `MATCH (p:Parada) WHERE toLower(p.zona) = toLower($zona) RETURN p ORDER BY p.id ASC`
        : `MATCH (p:Parada) RETURN p ORDER BY p.id ASC`;
      const result = await session.run(cypher, zona ? { zona } : {});
      return result.records.map((rec) => {
        const props = rec.get('p').properties as Record<string, unknown>;
        return {
          id: String(props.id),
          nombre: String(props.nombre),
          zona: String(props.zona),
          lat: toNum(props.lat),
          lng: toNum(props.lng),
        };
      });
    } finally {
      await session.close();
    }
  }

  async findParadaById(id: string): Promise<ParadaNode | null> {
    const session = getNeo4jDriver().session();
    try {
      const result = await session.run(
        'MATCH (p:Parada { id: $id }) RETURN p LIMIT 1',
        { id },
      );
      if (result.records.length === 0) return null;
      const props = result.records[0].get('p').properties as Record<string, unknown>;
      return {
        id: String(props.id),
        nombre: String(props.nombre),
        zona: String(props.zona),
        lat: toNum(props.lat),
        lng: toNum(props.lng),
      };
    } finally {
      await session.close();
    }
  }

  async fetchFullDirectedGraph(): Promise<{
    paradas: Map<string, ParadaNode>;
    edges: GraphEdgeRecord[];
  }> {
    await initDataSource();
    const session = getNeo4jDriver().session();
    try {
      const paradasList = await this.findAllParadas();
      const paradas = new Map(paradasList.map((p) => [p.id, p]));

      const result = await session.run(
        `
        MATCH (a:Parada)-[r:CONECTA]->(b:Parada)
        RETURN
          a.id AS desdeId,
          a.nombre AS desdeNombre,
          b.id AS hastaId,
          b.nombre AS hastaNombre,
          r.modo AS modo,
          r.linea AS linea,
          r.corredorId AS corredorId,
          r.tiempoMin AS tiempoMin,
          r.costo AS costo,
          r.co2Gramos AS co2Gramos,
          coalesce(r.distanciaKm, 1.0) AS distanciaKm
        `,
      );

      const edges: GraphEdgeRecord[] = result.records.map((rec) => ({
        desdeId: String(rec.get('desdeId')),
        desdeNombre: String(rec.get('desdeNombre')),
        hastaId: String(rec.get('hastaId')),
        hastaNombre: String(rec.get('hastaNombre')),
        modo: String(rec.get('modo')) as ModoTransporte,
        linea: String(rec.get('linea')),
        corredorId: String(rec.get('corredorId')),
        tiempoMin: toNum(rec.get('tiempoMin')),
        costo: toNum(rec.get('costo')),
        co2Gramos: toNum(rec.get('co2Gramos')),
        distanciaKm: toNum(rec.get('distanciaKm')),
      }));

      return { paradas, edges };
    } finally {
      await session.close();
    }
  }
}
