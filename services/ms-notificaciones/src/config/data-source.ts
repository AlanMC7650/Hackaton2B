import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { ConteoZonaAnonimizado } from '../entities/ConteoZonaAnonimizado.entity';
import { Notificacion } from '../entities/Notificacion.entity';
import { UbicacionTemporal } from '../entities/UbicacionTemporal.entity';
import { ViajeActivo } from '../entities/ViajeActivo.entity';
import { CreateNotificacionesTables1733076000003 } from '../migrations/1733076000003-CreateNotificacionesTables';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5434),
  username: process.env.DB_USER ?? 'urbanflow',
  password: process.env.DB_PASSWORD ?? 'urbanflow_pass',
  database: process.env.DB_NAME ?? 'urbanflow_notificaciones',
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
  entities: [ViajeActivo, UbicacionTemporal, Notificacion, ConteoZonaAnonimizado],
  migrations: [CreateNotificacionesTables1733076000003],
});

export async function initDataSource(): Promise<void> {
  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize();
    await AppDataSource.runMigrations();
    console.log(
      '[ms-notificaciones] Connected to postgres (urbanflow_notificaciones) and migrations applied',
    );
  }
}
