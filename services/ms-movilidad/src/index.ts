import 'reflect-metadata';
import express from 'express';
import {
  errorHandler,
  extractAuthContext,
  KafkaEventProducer,
} from '@urbanflow/shared';
import { AppDataSource, initDataSource } from './config/data-source';
import { MovilidadController } from './controllers/movilidad.controller';
import { MovilidadRepository } from './repositories/movilidad.repository';
import { createMovilidadRouter } from './routes/movilidad.routes';
import { MovilidadService } from './services/movilidad.service';

const app = express();
const PORT = Number(process.env.PORT ?? 3006);

app.use(express.json());
app.use(extractAuthContext);

const producer = new KafkaEventProducer('urbanflow-ms-movilidad');
const repository = new MovilidadRepository();
const service = new MovilidadService(repository, producer);
const controller = new MovilidadController(service);

app.get('/health', (_req, res) => {
  res.json({
    service: 'ms-movilidad',
    hu: 'HU-08',
    owner: 'I4',
    status: AppDataSource.isInitialized ? 'ok' : 'degraded',
    dbConnected: AppDataSource.isInitialized,
    timestamp: new Date().toISOString(),
  });
});

app.use('/', createMovilidadRouter(controller));
app.use(errorHandler);

async function bootstrap(): Promise<void> {
  app.listen(PORT, () => {
    console.log('[ms-movilidad] Listening on port ' + PORT);
  });

  try {
    await initDataSource();
    service.startExpirationSweeper(30_000);
  } catch (error) {
    console.error('[ms-movilidad] DB init warning:', error);
  }

  try {
    await producer.connect();
  } catch (error) {
    console.error('[ms-movilidad] Kafka producer startup warning:', error);
  }
}

void bootstrap();
