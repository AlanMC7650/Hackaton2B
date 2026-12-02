import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Pagos1764612000000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE TABLE monederos (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        referencia varchar(120) NOT NULL UNIQUE,
        saldo integer NOT NULL DEFAULT 0 CHECK (saldo >= 0),
        creado_en timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE medios_pago (
        ciudadano text NOT NULL REFERENCES monederos(referencia),
        medio text NOT NULL CHECK (medio IN ('NFC','APP','QR')),
        PRIMARY KEY (ciudadano, medio)
      );
      CREATE TABLE tarifas (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        modo text NOT NULL CHECK (modo IN ('BUS','METRO','SCOOTER','TRANSBORDO')),
        version integer NOT NULL,
        centavos integer NOT NULL CHECK (centavos >= 0),
        vigente_desde timestamptz NOT NULL,
        cambiado_por text NOT NULL,
        motivo text,
        UNIQUE (modo, version)
      );
      INSERT INTO tarifas (modo, version, centavos, vigente_desde, cambiado_por) VALUES
        ('BUS',1,250,'2000-01-01 UTC','sistema'), ('METRO',1,350,'2000-01-01 UTC','sistema'),
        ('SCOOTER',1,500,'2000-01-01 UTC','sistema'), ('TRANSBORDO',1,100,'2000-01-01 UTC','sistema');
      CREATE TABLE movimientos (
        id uuid PRIMARY KEY,
        ciudadano text NOT NULL REFERENCES monederos(referencia),
        tipo text NOT NULL CHECK (tipo IN ('RECARGA','VIAJE')),
        centavos integer NOT NULL CHECK (centavos >= 0),
        saldo integer NOT NULL CHECK (saldo >= 0),
        solicitud jsonb NOT NULL,
        creado_en timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX movimientos_ciudadano_fecha ON movimientos (ciudadano, creado_en DESC);
      CREATE TABLE viajes (
        id uuid PRIMARY KEY REFERENCES movimientos(id),
        medio text NOT NULL,
        descuento integer NOT NULL CHECK (descuento >= 0)
      );
      CREATE TABLE tramos (
        viaje_id uuid NOT NULL REFERENCES viajes(id),
        posicion integer NOT NULL,
        modo text NOT NULL,
        minutos integer NOT NULL,
        tarifa_id uuid NOT NULL REFERENCES tarifas(id),
        centavos integer NOT NULL,
        descuento integer NOT NULL,
        PRIMARY KEY (viaje_id, posicion)
      );
      CREATE TABLE pagos_outbox (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        topico text NOT NULL,
        clave text NOT NULL,
        evento jsonb NOT NULL
      );
    `);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query('DROP TABLE pagos_outbox, tramos, viajes, movimientos, tarifas, medios_pago, monederos');
  }
}
