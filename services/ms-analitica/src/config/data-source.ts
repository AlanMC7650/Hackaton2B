import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { MetricaMovilidad } from '../entities/MetricaMovilidad.entity';
import { InitAnaliticaContinuousAggregates1733095000000 } from '../migrations/1733095000000-InitAnaliticaContinuousAggregates';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5433),
  username: process.env.DB_USER ?? 'urbanflow',
  password: process.env.DB_PASSWORD ?? 'urbanflow_pass',
  database: process.env.DB_NAME ?? 'urbanflow_analitica',
  synchronize: false,
  logging: false,
  entities: [MetricaMovilidad],
  migrations: [InitAnaliticaContinuousAggregates1733095000000],
});

let initPromise: Promise<void> | null = null;

export async function initDataSource(): Promise<void> {
  if (AppDataSource.isInitialized) return;
  if (!initPromise) {
    initPromise = (async () => {
      try {
        await AppDataSource.initialize();
        await AppDataSource.runMigrations({ transaction: 'each' });
        console.log('[ms-analitica] Connected to TimescaleDB and migrations applied');
      } catch (error) {
        if (AppDataSource.isInitialized) {
          await AppDataSource.destroy().catch(() => undefined);
        }
        initPromise = null;
        throw error;
      }
    })();
  }
  await initPromise;
}
