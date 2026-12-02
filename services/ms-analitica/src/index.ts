import 'reflect-metadata';
import express from 'express';
import { errorHandler, extractAuthContext } from '@urbanflow/shared';
import { initDataSource } from './config/data-source';
import { AnaliticaController } from './controllers/analitica.controller';
import { startKafkaConsumers } from './kafka/consumers';
import { AnaliticaRepository } from './repositories/analitica.repository';
import { createAnaliticaRouter } from './routes/analitica.routes';
import { AnaliticaService } from './services/analitica.service';

const app = express();
const PORT = Number(process.env.PORT ?? 3009);

app.use(express.json());
app.use(extractAuthContext);

const repository = new AnaliticaRepository();
const service = new AnaliticaService(repository);
const controller = new AnaliticaController(service);

app.get('/health', (_req, res) => {
  res.json({
    service: 'ms-analitica',
    hu: 'HU-11',
    owner: 'I5',
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.use('/', createAnaliticaRouter(controller));
app.use(errorHandler);

async function bootstrap(): Promise<void> {
  app.listen(PORT, () => {
    console.log(`[ms-analitica] Listening on port ${PORT}`);
  });

  try {
    await initDataSource();
  } catch (error) {
    console.error('[ms-analitica] DB init warning:', error);
  }

  try {
    await startKafkaConsumers(service);
  } catch (error) {
    console.error('[ms-analitica] Kafka consumer warning:', error);
  }
}

void bootstrap();
