import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { AlertaRetrasoEmitida } from '../entities/AlertaRetrasoEmitida.entity';
import { PosicionVehiculo } from '../entities/PosicionVehiculo.entity';
import { InitTelemetriaHypertable1733080000000 } from '../migrations/1733080000000-InitTelemetriaHypertable';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5433),
  username: process.env.DB_USER ?? 'urbanflow',
  password: process.env.DB_PASSWORD ?? 'urbanflow_pass',
  database: process.env.DB_NAME ?? 'urbanflow_telemetria',
  synchronize: false,
  logging: false,
  entities: [PosicionVehiculo, AlertaRetrasoEmitida],
  migrations: [InitTelemetriaHypertable1733080000000],
});

let initPromise: Promise<void> | null = null;

export async function initDataSource(): Promise<void> {
  if (AppDataSource.isInitialized) return;
  if (!initPromise) {
    initPromise = (async () => {
      try {
        await AppDataSource.initialize();
        // 'each' respects MigrationInterface.transaction = false required by TimescaleDB continuous aggregates
        await AppDataSource.runMigrations({ transaction: 'each' });
        console.log('[ms-telemetria] Connected to TimescaleDB and migrations applied');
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
