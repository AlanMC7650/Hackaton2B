#!/bin/sh
set -e

mc alias set urbanflow http://minio:9000 "${MINIO_ACCESS_KEY:-urbanflow}" "${MINIO_SECRET_KEY:-urbanflow_minio}"
mc mb --ignore-existing urbanflow/urbanflow-datalake
mc cp /seed/historico_corredores.csv urbanflow/urbanflow-datalake/raw/corredores/year=2026/historico_corredores.csv
mc cp /seed/historico_corredores.csv urbanflow/urbanflow-datalake/curated/corredores/historico_corredores.csv

echo "MinIO Data Lake initialized with bucket urbanflow-datalake."
mc ls --recursive urbanflow/urbanflow-datalake
