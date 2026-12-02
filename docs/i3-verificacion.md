# UrbanFlow · Pagos y auditoría (I3)

## Demostración

1. Levanta la infraestructura de UrbanFlow y los servicios de pagos, auditoría y gateway. Los dos servicios aplican sus migraciones al iniciar.
2. En la SPA, entra como ciudadano y recarga el monedero. Simula un viaje con bus y metro. Usa 60 minutos en el segundo tramo para aplicar el descuento y 61 para comprobar el límite.
3. Entra como operador y cambia una tarifa. Comprueba su nueva versión en el historial.
4. Entra como auditor. Filtra por tipo o fecha, verifica la cadena de hashes y exporta los registros a CSV. El cambio de tarifa llega por Kafka.

La simulación usa bolivianos y las tarifas semilla de la migración. El descuento se aplica en un cambio de modo dentro de 60 minutos del tramo anterior y se limita al importe del tramo. NFC, QR y las recargas se simulan en el monedero de UrbanFlow. Los cobros se guardan con un identificador de operación y se publican mediante una tabla de salida transaccional.

Los filtros de auditoría usan UTC. El servicio separa el usuario de migraciones del usuario de ejecución. La base debe tener el rol de aplicación con conexión y acceso al esquema, tal como lo prepara el script de infraestructura del equipo. Los cambios de tarifa y el desvío registrado pueden incluir el contenido original del evento. La exportación exige rol de auditor.

## Verificación

En un entorno aislado, ejecuta `npm run build`. Configura `I3_API_URL`, `KAFKA_BROKERS` e `I3_DEMO_PASSWORD` en la sesión y ejecuta `node scripts/verify-i3.mjs`. La prueba hace recargas, cobros, cambios de tarifa y publica un desvío de demostración. Usa una base de datos de prueba con los usuarios semilla.

La prueba cubre recargas, reintentos, cobros concurrentes, saldo insuficiente, el límite de 60 minutos, eventos Kafka, deduplicación, filtros, integridad, CSV y autorización. Para el rol de ejecución de auditoría, PostgreSQL debe reportar permisos de lectura e inserción y denegar actualización, borrado y truncado.
