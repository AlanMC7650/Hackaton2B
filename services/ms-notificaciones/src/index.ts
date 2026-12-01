import 'reflect-metadata';
import express from 'express';
import { errorHandler, extractAuthContext } from '@urbanflow/shared';
import { initDataSource } from './config/data-source';
import { NotificacionesController } from './controllers/notificaciones.controller';
import { NotificacionesRepository } from './repositories/notificaciones.repository';
import { createNotificacionesRouter } from './routes/notificaciones.routes';
import { NotificacionesService } from './services/notificaciones.service';
import { startKafkaConsumers } from './kafka/consumers';

const app = express();
const PORT = Number(process.env.PORT ?? 3008);

app.use(express.json());
app.use(extractAuthContext);

const repository = new NotificacionesRepository();
const service = new NotificacionesService(repository);
const controller = new NotificacionesController(service);

app.get('/health', (_req, res) => {
  res.json({
    service: 'ms-notificaciones',
    hu: 'HU-10',
    owner: 'I4',
    status: 'ok',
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
    await startKafkaConsumers();
  } catch (error) {
    console.error('[ms-notificaciones] Kafka consumer warning:', error);
  }
}

void bootstrap();
