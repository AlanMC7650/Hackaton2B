import 'reflect-metadata';
import express from 'express';
import {
  errorHandler,
  extractAuthContext,
  KafkaEventProducer,
} from '@urbanflow/shared';
import { AppDataSource, initDataSource } from './config/data-source';
import { SemaforosController } from './controllers/semaforos.controller';
import { startKafkaConsumers } from './kafka/consumers';
import { SemaforosRepository } from './repositories/semaforos.repository';
import { createSemaforosRouter } from './routes/semaforos.routes';
import { SemaforosService } from './services/semaforos.service';

const app = express();
const PORT = Number(process.env.PORT ?? 3005);

app.use(express.json());
app.use(extractAuthContext);

const producer = new KafkaEventProducer('urbanflow-ms-semaforos');
const repository = new SemaforosRepository();
const service = new SemaforosService(repository, producer);
const controller = new SemaforosController(service);

app.get('/health', (_req, res) => {
  res.json({
    service: 'ms-semaforos',
    hu: 'HU-07',
    owner: 'I4',
    status: AppDataSource.isInitialized ? 'ok' : 'degraded',
    dbConnected: AppDataSource.isInitialized,
    timestamp: new Date().toISOString(),
  });
});

app.use('/', createSemaforosRouter(controller));
app.use(errorHandler);

async function bootstrap(): Promise<void> {
  app.listen(PORT, () => {
    console.log('[ms-semaforos] Listening on port ' + PORT);
  });

  try {
    await initDataSource();
  } catch (error) {
    console.error('[ms-semaforos] DB init warning:', error);
  }

  try {
    await producer.connect();
    await startKafkaConsumers(service);
  } catch (error) {
    console.error('[ms-semaforos] Kafka startup warning:', error);
  }
}

void bootstrap();
