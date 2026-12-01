import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Auditoria1764612000000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE TABLE registros_auditoria (
        secuencia bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        evento_id text NOT NULL UNIQUE,
        tipo text NOT NULL CHECK (tipo IN ('bus.reenrutado','tarifa.cambiada')),
        fecha timestamptz NOT NULL,
        origen text NOT NULL,
        actor text NOT NULL,
        evento jsonb NOT NULL,
        hash_anterior varchar(64) NOT NULL,
        hash varchar(64) NOT NULL,
        creado_en timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX registros_fecha_tipo ON registros_auditoria(fecha, tipo);
      CREATE FUNCTION i3_auditoria_inmutable() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'Los registros de auditoría son de solo inserción';
      END;
      $$;
      CREATE TRIGGER registros_auditoria_solo_insercion
        BEFORE UPDATE OR DELETE OR TRUNCATE ON registros_auditoria
        FOR EACH STATEMENT EXECUTE FUNCTION i3_auditoria_inmutable();
      REVOKE ALL ON registros_auditoria FROM PUBLIC;
    `);
    await this.grant(db);
  }

  private async grant(db: QueryRunner) {
    const role = process.env.AUDIT_DB_USER ?? 'auditor_app';
    if (!/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(role)) throw new Error('AUDIT_DB_USER no válido');
    const quoted = '"' + role + '"';
    await db.query(`
      REVOKE ALL ON registros_auditoria FROM ${quoted};
      GRANT SELECT, INSERT ON registros_auditoria TO ${quoted};
      GRANT USAGE ON SEQUENCE registros_auditoria_secuencia_seq TO ${quoted};
    `);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query('DROP TABLE registros_auditoria; DROP FUNCTION i3_auditoria_inmutable()');
  }
}
