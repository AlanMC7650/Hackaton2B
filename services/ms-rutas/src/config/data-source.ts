import neo4j, { type Driver } from 'neo4j-driver';

let driver: Driver | null = null;

export function getNeo4jDriver(): Driver {
  if (!driver) {
    const uri = process.env.NEO4J_URI ?? 'bolt://localhost:7687';
    const user = process.env.NEO4J_USER ?? 'neo4j';
    const password = process.env.NEO4J_PASSWORD ?? 'urbanflow_neo4j';
    driver = neo4j.driver(uri, neo4j.auth.basic(user, password));
  }
  return driver;
}

export async function initDataSource(): Promise<void> {
  const drv = getNeo4jDriver();
  await drv.verifyConnectivity();
  console.log('[ms-rutas] Connected to Neo4j');
}
