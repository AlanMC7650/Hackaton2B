import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitAnaliticaContinuousAggregates1733095000000 implements MigrationInterface {
  public readonly name = 'InitAnaliticaContinuousAggregates1733095000000';
  public readonly transaction = false;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS timescaledb;`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS metricas_movilidad (
        id UUID NOT NULL,
        registrado_en TIMESTAMPTZ NOT NULL,
        tipo_evento VARCHAR(48) NOT NULL,
        corredor_id VARCHAR(32) NOT NULL DEFAULT 'GENERAL',
        vehiculo_id VARCHAR(40),
        velocidad_kmh NUMERIC(6, 2),
        ocupacion_porcentaje NUMERIC(5, 2),
        puntual BOOLEAN,
        co2_evitado_gramos NUMERIC(10, 2) NOT NULL DEFAULT 0,
        monto_viaje NUMERIC(10, 2) NOT NULL DEFAULT 0,
        indice_congestion NUMERIC(5, 3),
        PRIMARY KEY (id, registrado_en)
      );
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_metricas_tipo_time
      ON metricas_movilidad (tipo_evento, registrado_en DESC);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_metricas_corredor_time
      ON metricas_movilidad (corredor_id, registrado_en DESC);
    `);

    await queryRunner.query(`
      SELECT create_hypertable(
        'metricas_movilidad',
        'registrado_en',
        chunk_time_interval => INTERVAL '1 day',
        if_not_exists => TRUE
      );
    `);

    // Continuous aggregate per minute (CA-03)
    await queryRunner.query(`
      CREATE MATERIALIZED VIEW IF NOT EXISTS kpi_movilidad_minuto
      WITH (timescaledb.continuous) AS
      SELECT
        time_bucket('1 minute', registrado_en) AS bucket,
        corredor_id,
        COUNT(*) AS total_eventos,
        COUNT(*) FILTER (WHERE tipo_evento = 'vehiculo.posicion') AS flujo_vehicular,
        COUNT(*) FILTER (WHERE puntual = TRUE) AS muestras_puntuales,
        COUNT(*) FILTER (WHERE puntual IS NOT NULL) AS muestras_puntualidad_total,
        AVG(velocidad_kmh) AS velocidad_promedio_kmh,
        AVG(ocupacion_porcentaje) AS ocupacion_promedio,
        SUM(co2_evitado_gramos) AS co2_evitado_gramos,
        SUM(monto_viaje) AS ingresos_totales,
        AVG(indice_congestion) AS congestion_promedio
      FROM metricas_movilidad
      GROUP BY bucket, corredor_id
      WITH NO DATA;
    `);

    await queryRunner.query(`
      SELECT add_continuous_aggregate_policy(
        'kpi_movilidad_minuto',
        start_offset => INTERVAL '2 hours',
        end_offset => INTERVAL '1 minute',
        schedule_interval => INTERVAL '1 minute',
        if_not_exists => TRUE
      );
    `);

    // Continuous aggregate per hour (CA-03)
    await queryRunner.query(`
      CREATE MATERIALIZED VIEW IF NOT EXISTS kpi_movilidad_hora
      WITH (timescaledb.continuous) AS
      SELECT
        time_bucket('1 hour', registrado_en) AS bucket,
        corredor_id,
        COUNT(*) AS total_eventos,
        COUNT(*) FILTER (WHERE tipo_evento = 'vehiculo.posicion') AS flujo_vehicular,
        COUNT(*) FILTER (WHERE puntual = TRUE) AS muestras_puntuales,
        COUNT(*) FILTER (WHERE puntual IS NOT NULL) AS muestras_puntualidad_total,
        AVG(velocidad_kmh) AS velocidad_promedio_kmh,
        AVG(ocupacion_porcentaje) AS ocupacion_promedio,
        SUM(co2_evitado_gramos) AS co2_evitado_gramos,
        SUM(monto_viaje) AS ingresos_totales,
        AVG(indice_congestion) AS congestion_promedio
      FROM metricas_movilidad
      GROUP BY bucket, corredor_id
      WITH NO DATA;
    `);

    await queryRunner.query(`
      SELECT add_continuous_aggregate_policy(
        'kpi_movilidad_hora',
        start_offset => INTERVAL '2 days',
        end_offset => INTERVAL '1 hour',
        schedule_interval => INTERVAL '15 minutes',
        if_not_exists => TRUE
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP MATERIALIZED VIEW IF EXISTS kpi_movilidad_hora CASCADE;`);
    await queryRunner.query(`DROP MATERIALIZED VIEW IF EXISTS kpi_movilidad_minuto CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS metricas_movilidad;`);
  }
}
