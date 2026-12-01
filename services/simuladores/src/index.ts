import express from 'express';
import {
  errorHandler,
  extractAuthContext,
  KafkaEventConsumer,
  KafkaEventProducer,
} from '@urbanflow/shared';
import { SimuladorController } from './controllers/simulador.controller';
import { createSimuladorRouter } from './routes/simulador.routes';
import { GpsSimulatorService } from './services/gpsSimulator.service';
import { NtcipSimulatorService } from './services/ntcipSimulator.service';
import { ScooterProviderService } from './services/scooterProvider.service';

const app = express();
const PORT = Number(process.env.PORT ?? 3010);

app.use(express.json());
app.use(extractAuthContext);

const producer = new KafkaEventProducer('urbanflow-simuladores');
const consumer = new KafkaEventConsumer('urbanflow-simuladores-ntcip', 'simuladores-ntcip-group');

const gpsService = new GpsSimulatorService(producer);
const ntcipService = new NtcipSimulatorService(consumer, producer);
const scooterService = new ScooterProviderService();
const controller = new SimuladorController(gpsService, ntcipService, scooterService);

app.get('/health', (_req, res) => {
  res.json({ service: 'simuladores', status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/', createSimuladorRouter(controller));
app.use(errorHandler);

async function bootstrap(): Promise<void> {
  app.listen(PORT, () => {
    console.log(`[simuladores] Listening on port ${PORT}`);
  });

  try {
    await producer.connect();
    await ntcipService.start();
    gpsService.start(2000);
    console.log('[simuladores] GPS (20 buses + 5 metro / 2s) and NTCIP 256B simulator active');
  } catch (error) {
    console.error('[simuladores] Kafka startup warning (will retry when broker is up):', error);
  }
}

void bootstrap();
