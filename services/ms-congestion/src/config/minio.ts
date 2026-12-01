import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';

export const MINIO_BUCKET = process.env.MINIO_BUCKET ?? 'urbanflow-datalake';

export const s3Client = new S3Client({
  endpoint: process.env.MINIO_ENDPOINT ?? 'http://localhost:9000',
  region: 'us-east-1',
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.MINIO_ACCESS_KEY ?? 'urbanflow',
    secretAccessKey: process.env.MINIO_SECRET_KEY ?? 'urbanflow_minio',
  },
});

export async function readDataLakeObjectAsText(key: string): Promise<string> {
  const response = await s3Client.send(
    new GetObjectCommand({
      Bucket: MINIO_BUCKET,
      Key: key,
    }),
  );
  if (!response.Body) {
    throw new Error(`Empty object body for s3://${MINIO_BUCKET}/${key}`);
  }
  return response.Body.transformToString('utf-8');
}
