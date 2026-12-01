import 'reflect-metadata';
import express from 'express';
import { errorHandler, extractAuthContext } from '@urbanflow/shared';
import { initDataSource } from './config/data-source';
import { TelemetriaController } from './controllers/telemetria.controller';
import { TelemetriaRepository } from './repositories/telemetria.repository';
import { createTelemetriaRouter } from './routes/telemetria.routes';
import { TelemetriaService } from './services/telemetria.service';
import { startKafkaConsumers } from './kafka/consumers';

const app = express();
const PORT = Number(process.env.PORT ?? 3001);

app.use(express.json());
app.use(extractAuthContext);

const repository = new TelemetriaRepository();
const service = new TelemetriaService(repository);
const controller = new TelemetriaController(service);

app.get('/health', (_req, res) => {
  res.json({
    service: 'ms-telemetria',
    hu: 'HU-03',
    owner: 'I2',
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.use('/', createTelemetriaRouter(controller));
app.use(errorHandler);

async function bootstrap(): Promise<void> {
  app.listen(PORT, () => {
    console.log('[ms-telemetria] Listening on port ' + PORT);
  });

  try {
    await initDataSource();
  } catch (error) {
    console.error('[ms-telemetria] DB init warning:', error);
  }

  try {
    await startKafkaConsumers();
  } catch (error) {
    console.error('[ms-telemetria] Kafka consumer warning:', error);
  }
}

void bootstrap();
