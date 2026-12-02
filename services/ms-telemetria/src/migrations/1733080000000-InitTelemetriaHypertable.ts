import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitTelemetriaHypertable1733080000000 implements MigrationInterface {
  public readonly name = 'InitTelemetriaHypertable1733080000000';
  // TimescaleDB continuous aggregates cannot be created inside a transaction block
  public readonly transaction = false;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS timescaledb;`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS posiciones_vehiculo (
        id UUID NOT NULL,
        registrado_en TIMESTAMPTZ NOT NULL,
        vehiculo_id VARCHAR(40) NOT NULL,
        tipo VARCHAR(16) NOT NULL,
        linea VARCHAR(32) NOT NULL,
        corredor_id VARCHAR(32) NOT NULL,
        conductor_id VARCHAR(64),
        lat NUMERIC(10, 6) NOT NULL,
        lng NUMERIC(10, 6) NOT NULL,
        velocidad_kmh NUMERIC(6, 2) NOT NULL,
        proxima_parada_id VARCHAR(32) NOT NULL,
        distancia_proxima_parada_m NUMERIC(10, 2) NOT NULL,
        retraso_segundos INT NOT NULL DEFAULT 0,
        ocupacion_porcentaje INT NOT NULL DEFAULT 0,
        PRIMARY KEY (id, registrado_en)
      );
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_posiciones_vehiculo_id_time
      ON posiciones_vehiculo (vehiculo_id, registrado_en DESC);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_posiciones_parada_time
      ON posiciones_vehiculo (proxima_parada_id, registrado_en DESC);
    `);

    // Convert to TimescaleDB hypertable partitioned by registrado_en (CA-01)
    await queryRunner.query(`
      SELECT create_hypertable(
        'posiciones_vehiculo',
        'registrado_en',
        chunk_time_interval => INTERVAL '1 day',
        if_not_exists => TRUE
      );
    `);

    // Deduplication table for bus.retrasado once per segment (CA-03)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS alertas_retraso_emitidas (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        vehiculo_id VARCHAR(40) NOT NULL,
        tramo_id VARCHAR(80) NOT NULL,
        linea VARCHAR(32) NOT NULL,
        corredor_id VARCHAR(32) NOT NULL,
        retraso_minutos INT NOT NULL,
        event_id UUID NOT NULL,
        emitido_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT uq_alerta_retraso_vehiculo_tramo UNIQUE (vehiculo_id, tramo_id)
      );
    `);

    // Continuous aggregate for compacting positions older than 7 days (CA-05)
    await queryRunner.query(`
      CREATE MATERIALIZED VIEW IF NOT EXISTS posiciones_vehiculo_horaria
      WITH (timescaledb.continuous) AS
      SELECT
        time_bucket('1 hour', registrado_en) AS bucket,
        vehiculo_id,
        tipo,
        linea,
        corredor_id,
        AVG(velocidad_kmh) AS velocidad_promedio_kmh,
        AVG(ocupacion_porcentaje) AS ocupacion_promedio,
        MAX(retraso_segundos) AS max_retraso_segundos,
        COUNT(*) AS muestras
      FROM posiciones_vehiculo
      GROUP BY bucket, vehiculo_id, tipo, linea, corredor_id
      WITH NO DATA;
    `);

    await queryRunner.query(`
      SELECT add_continuous_aggregate_policy(
        'posiciones_vehiculo_horaria',
        start_offset => INTERVAL '7 days',
        end_offset => INTERVAL '1 hour',
        schedule_interval => INTERVAL '1 hour',
        if_not_exists => TRUE
      );
    `);

    await queryRunner.query(`
      SELECT add_retention_policy(
        'posiciones_vehiculo',
        drop_after => INTERVAL '7 days',
        if_not_exists => TRUE
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `SELECT remove_retention_policy('posiciones_vehiculo', if_exists => TRUE);`,
    );
    await queryRunner.query(
      `DROP MATERIALIZED VIEW IF EXISTS posiciones_vehiculo_horaria CASCADE;`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS alertas_retraso_emitidas;`);
    await queryRunner.query(`DROP TABLE IF EXISTS posiciones_vehiculo;`);
  }
}
