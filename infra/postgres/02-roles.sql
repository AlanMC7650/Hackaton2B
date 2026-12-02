-- HU-01 CA-02: un rol por microservicio, duenio de su propia base y sin acceso a las demas.
-- Corre despues de 01-init-databases.sql. El superusuario urbanflow queda solo para administracion.

CREATE ROLE svc_pagos          LOGIN PASSWORD 'svc_pagos_pass';
CREATE ROLE svc_auditoria      LOGIN PASSWORD 'svc_auditoria_pass';
CREATE ROLE svc_semaforos      LOGIN PASSWORD 'svc_semaforos_pass';
CREATE ROLE svc_movilidad      LOGIN PASSWORD 'svc_movilidad_pass';
CREATE ROLE svc_notificaciones LOGIN PASSWORD 'svc_notificaciones_pass';

ALTER DATABASE urbanflow_pagos          OWNER TO svc_pagos;
ALTER DATABASE urbanflow_auditoria      OWNER TO svc_auditoria;
ALTER DATABASE urbanflow_semaforos      OWNER TO svc_semaforos;
ALTER DATABASE urbanflow_movilidad      OWNER TO svc_movilidad;
ALTER DATABASE urbanflow_notificaciones OWNER TO svc_notificaciones;

-- Nadie mas puede conectarse: solo el duenio (y auditor_app a auditoria, ya otorgado).
REVOKE CONNECT, TEMPORARY ON DATABASE urbanflow_pagos          FROM PUBLIC;
REVOKE CONNECT, TEMPORARY ON DATABASE urbanflow_auditoria      FROM PUBLIC;
REVOKE CONNECT, TEMPORARY ON DATABASE urbanflow_semaforos      FROM PUBLIC;
REVOKE CONNECT, TEMPORARY ON DATABASE urbanflow_movilidad      FROM PUBLIC;
REVOKE CONNECT, TEMPORARY ON DATABASE urbanflow_notificaciones FROM PUBLIC;
REVOKE CONNECT, TEMPORARY ON DATABASE postgres                 FROM PUBLIC;

-- Cada rol puede crear tablas en el schema public de su base (para las migraciones).
\connect urbanflow_pagos
ALTER SCHEMA public OWNER TO svc_pagos;
\connect urbanflow_semaforos
ALTER SCHEMA public OWNER TO svc_semaforos;
\connect urbanflow_movilidad
ALTER SCHEMA public OWNER TO svc_movilidad;
\connect urbanflow_notificaciones
ALTER SCHEMA public OWNER TO svc_notificaciones;

\connect urbanflow_auditoria
ALTER SCHEMA public OWNER TO svc_auditoria;
-- svc_auditoria crea las tablas con sus migraciones; auditor_app (runtime de HU-06) solo lee e inserta.
ALTER DEFAULT PRIVILEGES FOR ROLE svc_auditoria IN SCHEMA public GRANT SELECT, INSERT ON TABLES TO auditor_app;
ALTER DEFAULT PRIVILEGES FOR ROLE svc_auditoria IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO auditor_app;
