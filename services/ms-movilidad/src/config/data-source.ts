import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { ReporteDanio } from '../entities/ReporteDanio.entity';
import { ReservaVehiculo } from '../entities/ReservaVehiculo.entity';
import { VehiculoCompartido } from '../entities/VehiculoCompartido.entity';
import { CreateMovilidadTables1733076000002 } from '../migrations/1733076000002-CreateMovilidadTables';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER ?? 'urbanflow',
  password: process.env.DB_PASSWORD ?? 'urbanflow_pass',
  database: process.env.DB_NAME ?? 'urbanflow_movilidad',
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
  entities: [VehiculoCompartido, ReservaVehiculo, ReporteDanio],
  migrations: [CreateMovilidadTables1733076000002],
});

export async function initDataSource(): Promise<void> {
  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize();
    await AppDataSource.runMigrations();
    console.log('[ms-movilidad] Connected to postgres (urbanflow_movilidad) and migrations applied');
  }
}
