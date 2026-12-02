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
  await initDataSource();
  app.listen(PORT, () => {
    console.log('[ms-auditoria] Listening on port ' + PORT);
  });
  void startKafkaConsumers(service).catch((error) => {
    console.error('[ms-auditoria] Error al iniciar el consumidor:', error);
    process.exit(1);
  });
}

void bootstrap().catch((error) => {
  console.error('[ms-auditoria] Error de inicialización:', error);
  process.exit(1);
});
