# Diagrama de Despliegue en AWS — 99.95% SLA y 50.000 ev/s (HU-12 CA-04)

```mermaid
flowchart TB
  cf["CloudFront + WAF + S3\n(SPA UrbanFlow)"] --> alb["Application Load Balancer\nMulti-AZ + TLS"]

  subgraph VPC["AWS VPC (Multi-AZ: us-east-1a / us-east-1b / us-east-1c)"]
    alb --> eks["Amazon EKS (HPA Auto-Scaling)\nAPI Gateway + 9 Microservicios"]
    eks <--> msk["Amazon MSK (Kafka Multi-AZ)\n3 Brokers · Particionado por corredorId/vehiculoId"]

    eks --> rds["Amazon RDS PostgreSQL Multi-AZ\n(pagos, auditoria, semaforos, movilidad, notificaciones)"]
    eks --> ts["Timescale Cloud / RDS TimescaleDB Multi-AZ\n(telemetria, congestion, analitica)"]
    eks --> neo["Neo4j Aura / Cluster Causal 3 Nodos\n(rutas multimodales)"]
    eks --> s3["Amazon S3 Data Lake\n(raw / curated / analytics - 10 anios)"]
  end
```

## Justificacion de RNF

- **> 50.000 eventos/s en hora pico:** Amazon MSK con 3+ brokers y particionado por `vehiculoId`/`corredorId`, consumidores en Consumer Groups con Horizontal Pod Autoscaler (HPA) en EKS, e ingesta batch en hypertables de TimescaleDB.
- **99.95% disponibilidad (~21.6 min/mes max):** Despliegue Multi-AZ sin punto unico de fallo (ALB, EKS, MSK, RDS Multi-AZ, Neo4j cluster causal), health checks, circuit breakers y despliegues rolling zero-downtime.
