import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNotificacionesTables1733076000003 implements MigrationInterface {
  name = 'CreateNotificacionesTables1733076000003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS viajes_activos (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        ciudadano_id VARCHAR(64) NOT NULL,
        rol_usuario VARCHAR(24) NOT NULL DEFAULT 'CIUDADANO',
        linea VARCHAR(32) NOT NULL,
        corredor_id VARCHAR(32) NOT NULL,
        vehiculo_id VARCHAR(32),
        zona_origen VARCHAR(64) NOT NULL,
        zona_actual VARCHAR(64) NOT NULL,
        estado VARCHAR(16) NOT NULL DEFAULT 'ACTIVO',
        ubicaciones_eliminadas_count INT NOT NULL DEFAULT 0,
        iniciado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        finalizado_en TIMESTAMPTZ,
        creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_viajes_ciudadano_id ON viajes_activos (ciudadano_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_viajes_corredor ON viajes_activos (corredor_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_viajes_linea ON viajes_activos (linea)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_viajes_estado ON viajes_activos (estado)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS ubicaciones_temporales (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        viaje_id UUID NOT NULL REFERENCES viajes_activos(id) ON DELETE CASCADE,
        ciudadano_id VARCHAR(64) NOT NULL,
        lat NUMERIC(10, 6) NOT NULL,
        lng NUMERIC(10, 6) NOT NULL,
        zona VARCHAR(64) NOT NULL,
        registrado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_ubicaciones_viaje_id ON ubicaciones_temporales (viaje_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_ubicaciones_ciudadano_id ON ubicaciones_temporales (ciudadano_id)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS notificaciones (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        viaje_id UUID REFERENCES viajes_activos(id) ON DELETE SET NULL,
        destinatario_id VARCHAR(64) NOT NULL,
        tipo VARCHAR(32) NOT NULL,
        severidad VARCHAR(16) NOT NULL DEFAULT 'MEDIA',
        corredor_id VARCHAR(32) NOT NULL,
        linea VARCHAR(32),
        titulo VARCHAR(180) NOT NULL,
        mensaje TEXT NOT NULL,
        alternativa_sugerida TEXT,
        metadata JSONB,
        leida BOOLEAN NOT NULL DEFAULT FALSE,
        evento_origen_id VARCHAR(80),
        creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_notificaciones_viaje_id ON notificaciones (viaje_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_notificaciones_destinatario ON notificaciones (destinatario_id)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS conteos_zona_anonimizados (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        zona VARCHAR(64) NOT NULL,
        ventana_hora VARCHAR(32) NOT NULL,
        conteo_privado INT NOT NULL DEFAULT 0 CHECK (conteo_privado >= 0),
        epsilon NUMERIC(5, 2) NOT NULL DEFAULT 1.00,
        viajes_agregados INT NOT NULL DEFAULT 0,
        actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT uq_conteos_zona_ventana UNIQUE (zona, ventana_hora)
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS conteos_zona_anonimizados`);
    await queryRunner.query(`DROP TABLE IF EXISTS notificaciones`);
    await queryRunner.query(`DROP TABLE IF EXISTS ubicaciones_temporales`);
    await queryRunner.query(`DROP TABLE IF EXISTS viajes_activos`);
  }
}
