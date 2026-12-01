-- UrbanFlow PostgreSQL initialization: 1 isolated database per relational microservice
CREATE DATABASE urbanflow_pagos;
CREATE DATABASE urbanflow_auditoria;
CREATE DATABASE urbanflow_semaforos;
CREATE DATABASE urbanflow_movilidad;
CREATE DATABASE urbanflow_notificaciones;

-- Dedicated append-only role for ms-auditoria (HU-06 CA-02)
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'auditor_app') THEN
    CREATE ROLE auditor_app LOGIN PASSWORD 'auditor_app_pass';
  END IF;
END
$$;

GRANT CONNECT ON DATABASE urbanflow_auditoria TO auditor_app;

\connect urbanflow_auditoria

GRANT USAGE ON SCHEMA public TO auditor_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT ON TABLES TO auditor_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO auditor_app;

-- Second-layer append-only defense trigger function (for audit tables)
CREATE OR REPLACE FUNCTION prevent_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Audit records are append-only: % is forbidden on %', TG_OP, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;
