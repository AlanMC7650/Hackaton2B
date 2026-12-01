import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateMovilidadTables1733076000002 implements MigrationInterface {
  name = 'CreateMovilidadTables1733076000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS vehiculos_compartidos (
        id VARCHAR(32) PRIMARY KEY,
        tipo VARCHAR(16) NOT NULL,
        proveedor VARCHAR(64) NOT NULL,
        zona VARCHAR(64) NOT NULL,
        lat NUMERIC(10, 6) NOT NULL,
        lng NUMERIC(10, 6) NOT NULL,
        bateria_porcentaje INT NOT NULL CHECK (bateria_porcentaje >= 0 AND bateria_porcentaje <= 100),
        tarifa_minuto NUMERIC(8, 2) NOT NULL DEFAULT 0.80,
        estado VARCHAR(20) NOT NULL DEFAULT 'DISPONIBLE',
        creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_vehiculos_tipo ON vehiculos_compartidos (tipo)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_vehiculos_zona ON vehiculos_compartidos (zona)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_vehiculos_estado ON vehiculos_compartidos (estado)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS reservas_vehiculo (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        vehiculo_id VARCHAR(32) NOT NULL REFERENCES vehiculos_compartidos(id) ON DELETE CASCADE,
        ciudadano_id VARCHAR(64) NOT NULL,
        estado VARCHAR(20) NOT NULL DEFAULT 'ACTIVA',
        expira_en TIMESTAMPTZ NOT NULL,
        desbloqueado_en TIMESTAMPTZ,
        finalizado_en TIMESTAMPTZ,
        codigo_proveedor VARCHAR(120),
        ultimo_error_desbloqueo TEXT,
        creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_reservas_vehiculo_id ON reservas_vehiculo (vehiculo_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_reservas_ciudadano_id ON reservas_vehiculo (ciudadano_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_reservas_estado ON reservas_vehiculo (estado)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS reportes_danio (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        vehiculo_id VARCHAR(32) NOT NULL REFERENCES vehiculos_compartidos(id) ON DELETE CASCADE,
        ciudadano_id VARCHAR(64) NOT NULL,
        tipo_danio VARCHAR(24) NOT NULL,
        severidad VARCHAR(16) NOT NULL DEFAULT 'MEDIA',
        descripcion TEXT NOT NULL,
        creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_reportes_vehiculo_id ON reportes_danio (vehiculo_id)`,
    );

    // Seed idempotente de scooters y bicicletas compartidas en La Paz
    await queryRunner.query(`
      INSERT INTO vehiculos_compartidos (id, tipo, proveedor, zona, lat, lng, bateria_porcentaje, tarifa_minuto, estado)
      VALUES
        ('SC-101', 'SCOOTER', 'Lime', 'Centro', -16.495700, -68.133600, 92, 0.90, 'DISPONIBLE'),
        ('SC-102', 'SCOOTER', 'Tier', 'Centro', -16.501000, -68.130000, 84, 0.85, 'DISPONIBLE'),
        ('SC-103', 'SCOOTER', 'Lime', 'Sopocachi', -16.511000, -68.128000, 76, 0.90, 'DISPONIBLE'),
        ('SC-104', 'SCOOTER', 'Voi', 'Miraflores', -16.499500, -68.122500, 68, 0.80, 'DISPONIBLE'),
        ('SC-105', 'SCOOTER', 'Tier', 'Obrajes', -16.531000, -68.101000, 95, 0.85, 'DISPONIBLE'),
        ('SC-106', 'SCOOTER', 'Voi', 'Calacoto', -16.541500, -68.081000, 58, 0.80, 'DISPONIBLE'),
        ('SC-107', 'SCOOTER', 'Lime', 'Norte', -16.481000, -68.136000, 88, 0.90, 'DISPONIBLE'),
        ('BC-201', 'BICICLETA', 'BiciPaz', 'Centro', -16.503000, -68.127000, 100, 0.40, 'DISPONIBLE'),
        ('BC-202', 'BICICLETA', 'BiciPaz', 'Sopocachi', -16.514000, -68.126000, 100, 0.40, 'DISPONIBLE'),
        ('BC-203', 'BICICLETA', 'EcoBici', 'Miraflores', -16.504500, -68.122000, 82, 0.55, 'DISPONIBLE'),
        ('BC-204', 'BICICLETA', 'EcoBici', 'Calacoto', -16.543000, -68.077000, 91, 0.55, 'DISPONIBLE'),
        ('BC-205', 'BICICLETA', 'BiciPaz', 'Obrajes', -16.526000, -68.107000, 100, 0.40, 'DISPONIBLE')
      ON CONFLICT (id) DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS reportes_danio`);
    await queryRunner.query(`DROP TABLE IF EXISTS reservas_vehiculo`);
    await queryRunner.query(`DROP TABLE IF EXISTS vehiculos_compartidos`);
  }
}
