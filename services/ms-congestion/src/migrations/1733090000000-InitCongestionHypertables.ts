import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitCongestionHypertables1733090000000 implements MigrationInterface {
  public readonly name = 'InitCongestionHypertables1733090000000';
  public readonly transaction = false;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS timescaledb;`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS predicciones_congestion (
        id UUID NOT NULL,
        calculado_en TIMESTAMPTZ NOT NULL,
        corredor_id VARCHAR(32) NOT NULL,
        corredor_nombre VARCHAR(120) NOT NULL,
        horizonte_minutos INT NOT NULL DEFAULT 30,
        indice_congestion_previsto NUMERIC(5, 3) NOT NULL,
        velocidad_actual_kmh NUMERIC(6, 2) NOT NULL,
        velocidad_historica_kmh NUMERIC(6, 2) NOT NULL,
        severidad VARCHAR(16) NOT NULL,
        alerta_publicada BOOLEAN NOT NULL DEFAULT FALSE,
        PRIMARY KEY (id, calculado_en)
      );
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_predicciones_corredor_time
      ON predicciones_congestion (corredor_id, calculado_en DESC);
    `);

    await queryRunner.query(`
      SELECT create_hypertable(
        'predicciones_congestion',
        'calculado_en',
        chunk_time_interval => INTERVAL '1 day',
        if_not_exists => TRUE
      );
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS reenrutamientos_bus (
        id UUID NOT NULL,
        publicado_en TIMESTAMPTZ NOT NULL,
        event_id UUID NOT NULL,
        vehiculo_id VARCHAR(40) NOT NULL,
        linea VARCHAR(32) NOT NULL,
        conductor_id VARCHAR(64),
        corredor_origen_id VARCHAR(32) NOT NULL,
        ruta_original JSONB NOT NULL,
        ruta_nueva JSONB NOT NULL,
        motivo VARCHAR(240) NOT NULL,
        detectado_en TIMESTAMPTZ NOT NULL,
        latencia_ms INT NOT NULL,
        actor VARCHAR(64) NOT NULL,
        PRIMARY KEY (id, publicado_en)
      );
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_reenrutamientos_corredor_time
      ON reenrutamientos_bus (corredor_origen_id, publicado_en DESC);
    `);

    await queryRunner.query(`
      SELECT create_hypertable(
        'reenrutamientos_bus',
        'publicado_en',
        chunk_time_interval => INTERVAL '1 day',
        if_not_exists => TRUE
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS reenrutamientos_bus;`);
    await queryRunner.query(`DROP TABLE IF EXISTS predicciones_congestion;`);
  }
}
