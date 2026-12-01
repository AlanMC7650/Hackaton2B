#!/bin/sh
set -e

BROKERS="redpanda:9092"

create_topic() {
  TOPIC="$1"
  PARTITIONS="$2"
  echo "Ensuring topic: ${TOPIC} (partitions=${PARTITIONS})"
  rpk topic create "${TOPIC}" --brokers "${BROKERS}" --partitions "${PARTITIONS}" --replicas 1 || true
}

create_topic "vehiculo.posicion" 6
create_topic "bus.retrasado" 3
create_topic "emergencia.detectada" 3
create_topic "semaforo.comando" 3
create_topic "semaforo.acuse" 3
create_topic "congestion.prevista" 3
create_topic "bus.reenrutado" 3
create_topic "tarifa.cambiada" 1
create_topic "viaje.pagado" 3
create_topic "vehiculo.compartido.evento" 3

echo "All UrbanFlow Kafka topics are ready:"
rpk topic list --brokers "${BROKERS}"
