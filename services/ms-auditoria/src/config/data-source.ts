import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { Auditoria1764612000000 } from '../migrations/1764612000000-Auditoria';

const base = {
  type: 'postgres' as const,
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5434),
  database: process.env.DB_NAME ?? 'urbanflow_auditoria',
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
};

const runtimeUser = process.env.AUDIT_DB_USER ?? 'auditor_app';

export const AppDataSource = new DataSource({
  ...base,
  username: runtimeUser,
  password: process.env.AUDIT_DB_PASSWORD ?? 'auditor_app_pass',
});

export async function initDataSource(): Promise<void> {
  const owner = process.env.DB_USER ?? 'urbanflow';
  if (owner === runtimeUser) {
    throw new Error('El usuario de auditoría debe ser distinto del usuario de migraciones');
  }
  const schema = new DataSource({
    ...base, username: owner, password: process.env.DB_PASSWORD ?? 'urbanflow_pass',
    migrations: [Auditoria1764612000000],
  });
  await schema.initialize();
  try { await schema.runMigrations(); } finally { await schema.destroy(); }
  await AppDataSource.initialize();
}
