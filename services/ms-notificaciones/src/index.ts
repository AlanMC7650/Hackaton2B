import 'reflect-metadata';
import express from 'express';
import {
  errorHandler,
  extractAuthContext,
  KafkaEventProducer,
} from '@urbanflow/shared';
import { AppDataSource, initDataSource } from './config/data-source';
import { NotificacionesController } from './controllers/notificaciones.controller';
import { startKafkaConsumers } from './kafka/consumers';
import { NotificacionesRepository } from './repositories/notificaciones.repository';
import { createNotificacionesRouter } from './routes/notificaciones.routes';
import { NotificacionesService } from './services/notificaciones.service';
import { SseHub } from './sse/sseHub';

const app = express();
const PORT = Number(process.env.PORT ?? 3008);

app.use(express.json());
app.use(extractAuthContext);

const sseHub = new SseHub();
const producer = new KafkaEventProducer('urbanflow-ms-notificaciones');
const repository = new NotificacionesRepository();
const service = new NotificacionesService(repository, sseHub, producer);
const controller = new NotificacionesController(service);

app.get('/health', (_req, res) => {
  res.json({
    service: 'ms-notificaciones',
    hu: 'HU-10',
    owner: 'I4',
    status: AppDataSource.isInitialized ? 'ok' : 'degraded',
    dbConnected: AppDataSource.isInitialized,
    sseClients: sseHub.getConnectedClientsCount(),
    timestamp: new Date().toISOString(),
  });
});

app.use('/', createNotificacionesRouter(controller));
app.use(errorHandler);

async function bootstrap(): Promise<void> {
  app.listen(PORT, () => {
    console.log('[ms-notificaciones] Listening on port ' + PORT);
  });

  try {
    await initDataSource();
  } catch (error) {
    console.error('[ms-notificaciones] DB init warning:', error);
  }

  try {
    await producer.connect();
    await startKafkaConsumers(service);
  } catch (error) {
    console.error('[ms-notificaciones] Kafka startup warning:', error);
  }
}

void bootstrap();
