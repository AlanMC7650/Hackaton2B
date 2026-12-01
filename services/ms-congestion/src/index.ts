import 'reflect-metadata';
import express from 'express';
import { errorHandler, extractAuthContext } from '@urbanflow/shared';
import { initDataSource } from './config/data-source';
import { CongestionController } from './controllers/congestion.controller';
import { CongestionRepository } from './repositories/congestion.repository';
import { createCongestionRouter } from './routes/congestion.routes';
import { CongestionService } from './services/congestion.service';
import { startKafkaConsumers } from './kafka/consumers';

const app = express();
const PORT = Number(process.env.PORT ?? 3007);

app.use(express.json());
app.use(extractAuthContext);

const repository = new CongestionRepository();
const service = new CongestionService(repository);
const controller = new CongestionController(service);

app.get('/health', (_req, res) => {
  res.json({
    service: 'ms-congestion',
    hu: 'HU-09',
    owner: 'I5',
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.use('/', createCongestionRouter(controller));
app.use(errorHandler);

async function bootstrap(): Promise<void> {
  app.listen(PORT, () => {
    console.log('[ms-congestion] Listening on port ' + PORT);
  });

  try {
    await initDataSource();
  } catch (error) {
    console.error('[ms-congestion] DB init warning:', error);
  }

  try {
    await startKafkaConsumers();
  } catch (error) {
    console.error('[ms-congestion] Kafka consumer warning:', error);
  }
}

void bootstrap();
