# Despliegue en AWS — 99,95 % de disponibilidad y 50 000 eventos/s (HU-12 CA-04)

```mermaid
flowchart TB
  usuarios["Ciudadanos, conductores, operadores,<br/>analistas y auditores"]
  usuarios --> cf["CloudFront + WAF<br/>SPA en S3"]
  usuarios --> apigw["ALB público<br/>TLS, varias AZ"]

  subgraph vpc["VPC UrbanFlow · 3 zonas de disponibilidad"]
    direction TB
    subgraph eks["Amazon EKS · nodos en 3 AZ · HPA + Cluster Autoscaler"]
      gw["API Gateway<br/>≥ 3 pods"]
      ms["9 microservicios sin estado<br/>≥ 2 pods por AZ"]
      gw --> ms
    end

    msk[["Amazon MSK<br/>3 brokers, uno por AZ<br/>replicación 3, min.insync 2"]]
    rds[("RDS PostgreSQL Multi-AZ<br/>pagos, auditoria, semaforos,<br/>movilidad, notificaciones")]
    ts[("Timescale en EC2<br/>primario + réplica en otra AZ<br/>telemetria, congestion, analitica")]
    neo[("Neo4j clúster causal<br/>3 nodos, uno por AZ")]
    vpn["VPN site-to-site<br/>Virtual Private Gateway"]

    ms <--> msk
    ms --> rds
    ms --> ts
    ms --> neo
  end

  apigw --> gw

  subgraph lake["Data lake existente de la alcaldía"]
    s3[("Amazon S3<br/>raw / curated / analytics")]
    glue["AWS Glue<br/>catálogo y ETL a Parquet"]
    athena["Amazon Athena<br/>consultas SQL"]
    s3 --- glue --- athena
  end

  msk -- "MSK Connect · sink a S3 raw/" --> s3
  ms -- "históricos por corredor" --> s3

  red4g["Red 4G privada<br/>controladores NTCIP"]
  ms -- "comandos ≤ 256 bytes" --> vpn --> red4g
  flota["Flota GPS"] -- "posiciones" --> apigw
```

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
