#!/bin/sh
set -e

ENDPOINT="http://minio:9000"
BUCKET="urbanflow-datalake"

echo "Waiting for MinIO S3 endpoint at ${ENDPOINT}..."
ATTEMPTS=0
until aws --endpoint-url "${ENDPOINT}" s3 ls >/dev/null 2>&1; do
  ATTEMPTS=$((ATTEMPTS + 1))
  if [ "${ATTEMPTS}" -ge 30 ]; then
    echo "MinIO did not become ready in time"
    exit 1
  fi
  sleep 2
done

aws --endpoint-url "${ENDPOINT}" s3 mb "s3://${BUCKET}" || true
aws --endpoint-url "${ENDPOINT}" s3 cp /seed/historico_corredores.csv "s3://${BUCKET}/raw/corredores/year=2026/historico_corredores.csv"
aws --endpoint-url "${ENDPOINT}" s3 cp /seed/historico_corredores.csv "s3://${BUCKET}/curated/corredores/historico_corredores.csv"

echo "MinIO Data Lake initialized with bucket ${BUCKET}:"
aws --endpoint-url "${ENDPOINT}" s3 ls "s3://${BUCKET}" --recursive
