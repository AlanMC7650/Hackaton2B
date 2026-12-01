import 'reflect-metadata';
import express from 'express';
import { errorHandler, extractAuthContext } from '@urbanflow/shared';
import { initDataSource } from './config/data-source';
import { AuditoriaController } from './controllers/auditoria.controller';
import { AuditoriaRepository } from './repositories/auditoria.repository';
import { createAuditoriaRouter } from './routes/auditoria.routes';
import { AuditoriaService } from './services/auditoria.service';
import { startKafkaConsumers } from './kafka/consumers';

const app = express();
const PORT = Number(process.env.PORT ?? 3004);

app.use(express.json());
app.use(extractAuthContext);

const repository = new AuditoriaRepository();
const service = new AuditoriaService(repository);
const controller = new AuditoriaController(service);

app.get('/health', (_req, res) => {
  res.json({
    service: 'ms-auditoria',
    hu: 'HU-06',
    owner: 'I3',
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.use('/', createAuditoriaRouter(controller));
app.use(errorHandler);

async function bootstrap(): Promise<void> {
  app.listen(PORT, () => {
    console.log('[ms-auditoria] Listening on port ' + PORT);
  });

  try {
    await initDataSource();
  } catch (error) {
    console.error('[ms-auditoria] DB init warning:', error);
  }

  try {
    await startKafkaConsumers();
  } catch (error) {
    console.error('[ms-auditoria] Kafka consumer warning:', error);
  }
}

void bootstrap();
