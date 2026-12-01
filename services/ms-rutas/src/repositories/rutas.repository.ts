import { getNeo4jDriver } from '../config/data-source';

export class RutasRepository {
  async countParadas(): Promise<number> {
    const session = getNeo4jDriver().session();
    try {
      const result = await session.run('MATCH (p:Parada) RETURN count(p) AS total');
      const total = result.records[0]?.get('total');
      return typeof total?.toNumber === 'function' ? total.toNumber() : Number(total ?? 0);
    } finally {
      await session.close();
    }
  }
}
