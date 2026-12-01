import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { RegistroAuditoria } from '../entities/RegistroAuditoria.entity';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER ?? 'urbanflow',
  password: process.env.DB_PASSWORD ?? 'urbanflow_pass',
  database: process.env.DB_NAME ?? 'urbanflow_auditoria',
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
  entities: [RegistroAuditoria],
  migrations: ['dist/migrations/*.js'],
});

export async function initDataSource(): Promise<void> {
  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize();
    console.log('[ms-auditoria] Connected to postgres (urbanflow_auditoria)');
  }
}
