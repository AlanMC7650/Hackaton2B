import neo4j, { type Driver } from 'neo4j-driver';
import { runIdempotentNeo4jSeed } from './seed';

let driver: Driver | null = null;
let seeded = false;
let initPromise: Promise<void> | null = null;

export function getNeo4jDriver(): Driver {
  if (!driver) {
    const uri = process.env.NEO4J_URI ?? 'bolt://127.0.0.1:7687';
    const user = process.env.NEO4J_USER ?? 'neo4j';
    const password = process.env.NEO4J_PASSWORD ?? 'urbanflow_neo4j';
    driver = neo4j.driver(uri, neo4j.auth.basic(user, password));
  }
  return driver;
}

export async function initDataSource(): Promise<void> {
  if (seeded) return;
  if (!initPromise) {
    initPromise = (async () => {
      try {
        const drv = getNeo4jDriver();
        await drv.verifyConnectivity();
        const result = await runIdempotentNeo4jSeed();
        seeded = true;
        console.log(
          `[ms-rutas] Connected to Neo4j and seeded ${result.paradas} stops / ${result.tramosBidireccionales} directed edges`,
        );
      } catch (error) {
        initPromise = null;
        throw error;
      }
    })();
  }
  await initPromise;
}
