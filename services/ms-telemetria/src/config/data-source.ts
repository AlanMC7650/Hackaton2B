import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { PosicionVehiculo } from '../entities/PosicionVehiculo.entity';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5433),
  username: process.env.DB_USER ?? 'urbanflow',
  password: process.env.DB_PASSWORD ?? 'urbanflow_pass',
  database: process.env.DB_NAME ?? 'urbanflow_telemetria',
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
  entities: [PosicionVehiculo],
  migrations: ['dist/migrations/*.js'],
});

export async function initDataSource(): Promise<void> {
  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize();
    console.log('[ms-telemetria] Connected to timescaledb (urbanflow_telemetria)');
  }
}
