-- HU-01 CA-02: un rol por microservicio time-series, duenio de su propia base y sin acceso a las demas.
-- Corre despues de 01-init-databases.sql, que ya creo la extension timescaledb en cada base.

CREATE ROLE svc_telemetria LOGIN PASSWORD 'svc_telemetria_pass';
CREATE ROLE svc_congestion LOGIN PASSWORD 'svc_congestion_pass';
CREATE ROLE svc_analitica  LOGIN PASSWORD 'svc_analitica_pass';

ALTER DATABASE urbanflow_telemetria OWNER TO svc_telemetria;
ALTER DATABASE urbanflow_congestion OWNER TO svc_congestion;
ALTER DATABASE urbanflow_analitica  OWNER TO svc_analitica;

REVOKE CONNECT, TEMPORARY ON DATABASE urbanflow_telemetria FROM PUBLIC;
REVOKE CONNECT, TEMPORARY ON DATABASE urbanflow_congestion FROM PUBLIC;
REVOKE CONNECT, TEMPORARY ON DATABASE urbanflow_analitica  FROM PUBLIC;
REVOKE CONNECT, TEMPORARY ON DATABASE postgres             FROM PUBLIC;

\connect urbanflow_telemetria
ALTER SCHEMA public OWNER TO svc_telemetria;
\connect urbanflow_congestion
ALTER SCHEMA public OWNER TO svc_congestion;
\connect urbanflow_analitica
ALTER SCHEMA public OWNER TO svc_analitica;
