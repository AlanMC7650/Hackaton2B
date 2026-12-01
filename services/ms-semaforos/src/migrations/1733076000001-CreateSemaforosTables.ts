import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSemaforosTables1733076000001 implements MigrationInterface {
  name = 'CreateSemaforosTables1733076000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS semaforos (
        id VARCHAR(32) PRIMARY KEY,
        nombre VARCHAR(120) NOT NULL,
        corredor_id VARCHAR(32) NOT NULL,
        parada_id VARCHAR(32),
        lat NUMERIC(10, 6) NOT NULL,
        lng NUMERIC(10, 6) NOT NULL,
        fase_actual VARCHAR(16) NOT NULL DEFAULT 'ROJO',
        modo_prioridad VARCHAR(24) NOT NULL DEFAULT 'NORMAL',
        prioridad_hasta TIMESTAMPTZ,
        ultimo_comando_id UUID,
        creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_semaforos_corredor ON semaforos (corredor_id)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_semaforos_parada ON semaforos (parada_id)
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS comandos_semaforo (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        codigo_corto VARCHAR(24) NOT NULL UNIQUE,
        semaforo_id VARCHAR(32) NOT NULL REFERENCES semaforos(id) ON DELETE CASCADE,
        corredor_id VARCHAR(32) NOT NULL,
        prioridad VARCHAR(24) NOT NULL,
        accion VARCHAR(32) NOT NULL,
        duracion_segundos INT NOT NULL,
        origen_tipo VARCHAR(32) NOT NULL,
        origen_evento_id VARCHAR(80),
        payload_compacto VARCHAR(256) NOT NULL,
        bytes INT NOT NULL CHECK (bytes <= 256),
        estado VARCHAR(16) NOT NULL DEFAULT 'ENVIADO',
        motivo_acuse TEXT,
        bytes_recibidos INT,
        enviado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        acuse_recibido_en TIMESTAMPTZ,
        creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_comandos_semaforo_id ON comandos_semaforo (semaforo_id)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_comandos_corredor ON comandos_semaforo (corredor_id)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_comandos_estado ON comandos_semaforo (estado)
    `);

    // Seed idempotente de 15 semaforos distribuidos en los 5 corredores de La Paz
    await queryRunner.query(`
      INSERT INTO semaforos (id, nombre, corredor_id, parada_id, lat, lng, fase_actual, modo_prioridad)
      VALUES
        ('SEM-01', 'Terminal Norte - Av. Montes', 'COR-01', 'P01', -16.475000, -68.140000, 'VERDE', 'NORMAL'),
        ('SEM-02', 'Plaza Libertad - Av. Montes', 'COR-01', 'P02', -16.481000, -68.136000, 'ROJO', 'NORMAL'),
        ('SEM-03', 'Estacion Central Metro', 'COR-01', 'P03', -16.489000, -68.135000, 'VERDE', 'NORMAL'),
        ('SEM-04', 'Av. Saavedra - Hospital General', 'COR-02', 'P07', -16.504500, -68.122000, 'ROJO', 'NORMAL'),
        ('SEM-05', 'Miraflores Norte - Estadio', 'COR-02', 'P13', -16.499500, -68.122500, 'AMARILLO', 'NORMAL'),
        ('SEM-06', 'Miraflores Sur - Puente', 'COR-02', 'P15', -16.507000, -68.118000, 'VERDE', 'NORMAL'),
        ('SEM-07', 'Curva de Holguin', 'COR-03', 'P16', -16.520000, -68.113000, 'ROJO', 'NORMAL'),
        ('SEM-08', 'Obrajes Calle 17', 'COR-03', 'P18', -16.531000, -68.101000, 'VERDE', 'NORMAL'),
        ('SEM-09', 'Calacoto Calle 21 - San Miguel', 'COR-03', 'P20', -16.541500, -68.081000, 'ROJO', 'NORMAL'),
        ('SEM-10', 'Plaza Mayor - El Prado', 'COR-04', 'P05', -16.495700, -68.133600, 'VERDE', 'NORMAL'),
        ('SEM-11', 'Campus Universitario - Av. Villazon', 'COR-04', 'P06', -16.501000, -68.130000, 'ROJO', 'NORMAL'),
        ('SEM-12', 'Parque Urbano Central', 'COR-04', 'P08', -16.503000, -68.127000, 'AMARILLO', 'NORMAL'),
        ('SEM-13', 'Distrito Financiero - Av. Arce', 'COR-05', 'P09', -16.508000, -68.129000, 'VERDE', 'NORMAL'),
        ('SEM-14', 'Estacion Sopocachi - 20 de Octubre', 'COR-05', 'P10', -16.511000, -68.128000, 'ROJO', 'NORMAL'),
        ('SEM-15', 'Plaza Avaroa - Sanchez Lima', 'COR-05', 'P11', -16.514000, -68.126000, 'VERDE', 'NORMAL')
      ON CONFLICT (id) DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS comandos_semaforo`);
    await queryRunner.query(`DROP TABLE IF EXISTS semaforos`);
  }
}
