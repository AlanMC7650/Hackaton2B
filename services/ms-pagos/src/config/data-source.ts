import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { Monedero } from '../entities/Monedero.entity';
import { Pagos1764612000000 } from '../migrations/1764612000000-Pagos';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5434),
  username: process.env.DB_USER ?? 'urbanflow',
  password: process.env.DB_PASSWORD ?? 'urbanflow_pass',
  database: process.env.DB_NAME ?? 'urbanflow_pagos',
  synchronize: false,
  entities: [Monedero],
  migrations: [Pagos1764612000000],
});

export async function initDataSource(): Promise<void> {
  await AppDataSource.initialize();
  await AppDataSource.runMigrations();
}
