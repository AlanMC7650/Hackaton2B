import 'reflect-metadata';
import express from 'express';
import {
  errorHandler,
  extractAuthContext,
  KafkaEventProducer,
} from '@urbanflow/shared';
import { initDataSource } from './config/data-source';
import { CongestionController } from './controllers/congestion.controller';
import { startKafkaConsumers } from './kafka/consumers';
import { CongestionRepository } from './repositories/congestion.repository';
import { createCongestionRouter } from './routes/congestion.routes';
import { CongestionService } from './services/congestion.service';

const app = express();
const PORT = Number(process.env.PORT ?? 3007);

app.use(express.json());
app.use(extractAuthContext);

const producer = new KafkaEventProducer('urbanflow-ms-congestion-producer');
const repository = new CongestionRepository();
const service = new CongestionService(repository, producer);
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
    console.log(`[ms-congestion] Listening on port ${PORT}`);
  });

  try {
    await initDataSource();
  } catch (error) {
    console.error('[ms-congestion] DB init warning:', error);
  }

  await service.loadHistoricalData();

  try {
    await producer.connect();
    await startKafkaConsumers(service);
  } catch (error) {
    console.error('[ms-congestion] Kafka init warning:', error);
  }

  service.startScheduler(60_000);
}

void bootstrap();
