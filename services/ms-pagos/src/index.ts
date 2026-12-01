import 'reflect-metadata';
import express from 'express';
import { errorHandler, extractAuthContext } from '@urbanflow/shared';
import { iniciarPublicador } from './kafka/outbox';
import { initDataSource } from './config/data-source';
import { PagosController } from './controllers/pagos.controller';
import { PagosRepository } from './repositories/pagos.repository';
import { createPagosRouter } from './routes/pagos.routes';
import { PagosService } from './services/pagos.service';

const app = express();
const PORT = Number(process.env.PORT ?? 3003);

app.use(express.json());
app.use(extractAuthContext);

const repository = new PagosRepository();
const service = new PagosService(repository);
const controller = new PagosController(service);

app.get('/health', (_req, res) => {
  res.json({
    service: 'ms-pagos',
    hu: 'HU-05',
    owner: 'I3',
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.use('/', createPagosRouter(controller));
app.use(errorHandler);

async function bootstrap(): Promise<void> {
  await initDataSource();
  app.listen(PORT, () => {
    console.log('[ms-pagos] Listening on port ' + PORT);
  });
  iniciarPublicador();
}

void bootstrap().catch((error) => {
  console.error('[ms-pagos] Error de inicialización:', error);
  process.exit(1);
});
