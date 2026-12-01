import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { ComandoSemaforo } from '../entities/ComandoSemaforo.entity';
import { Semaforo } from '../entities/Semaforo.entity';
import { CreateSemaforosTables1733076000001 } from '../migrations/1733076000001-CreateSemaforosTables';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER ?? 'urbanflow',
  password: process.env.DB_PASSWORD ?? 'urbanflow_pass',
  database: process.env.DB_NAME ?? 'urbanflow_semaforos',
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
  entities: [Semaforo, ComandoSemaforo],
  migrations: [CreateSemaforosTables1733076000001],
});

export async function initDataSource(): Promise<void> {
  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize();
    await AppDataSource.runMigrations();
    console.log('[ms-semaforos] Connected to postgres (urbanflow_semaforos) and migrations applied');
  }
}
