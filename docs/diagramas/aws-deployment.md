# Despliegue en AWS — 99,95 % de disponibilidad y 50 000 eventos/s (HU-12 CA-04)

![diagram](./aws-deployment-1.png)

## Por qué cumple los requisitos

- **99,95 % (≈ 22 min de caída al mes):** no hay un punto único de falla. ALB, EKS, MSK, RDS y Neo4j están repartidos en 3 zonas de disponibilidad, así que si se cae una zona el sistema sigue funcionando con las otras dos. Los pods tienen health checks y se despliegan de forma escalonada (rolling), sin cortar el servicio.
- **50 000 eventos/s:** `vehiculo.posicion` se particiona por `vehiculoId` en MSK (por ejemplo, 48 particiones), y cada grupo de consumidores escala horizontalmente con el HPA hasta un pod por partición. Los servicios no guardan estado, y TimescaleDB recibe las posiciones por lotes en hypertables.

## Equivalencias con el entorno local

| Local (docker compose) | AWS |
|---|---|
| Redpanda | Amazon MSK |
| Postgres 16 | RDS PostgreSQL Multi-AZ |
| TimescaleDB | Timescale en EC2 con réplica, o Timescale Cloud |
| Neo4j 5 | Neo4j en clúster causal |
| MinIO | S3 existente de la alcaldía + Glue + Athena |
| api-gateway | ALB + API Gateway en EKS |
| simuladores | Flota GPS real, controladores NTCIP por VPN y APIs de proveedores |
