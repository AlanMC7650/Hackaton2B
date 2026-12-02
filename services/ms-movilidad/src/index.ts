import 'reflect-metadata';
import express from 'express';
import { errorHandler, extractAuthContext } from '@urbanflow/shared';
import { initDataSource } from './config/data-source';
import { MovilidadController } from './controllers/movilidad.controller';
import { MovilidadRepository } from './repositories/movilidad.repository';
import { createMovilidadRouter } from './routes/movilidad.routes';
import { MovilidadService } from './services/movilidad.service';

const app = express();
const PORT = Number(process.env.PORT ?? 3006);
app.use((_req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  if (_req.method === 'OPTIONS') { res.sendStatus(204); return; }
  next();
});
app.use(express.json());
app.use(extractAuthContext);

const repository = new MovilidadRepository();
const service = new MovilidadService(repository);
const controller = new MovilidadController(service);

app.get('/health', (_req, res) => {
  res.json({
    service: 'ms-movilidad',
    hu: 'HU-08',
    owner: 'I4',
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.use('/', createMovilidadRouter(controller));
app.use(errorHandler);

async function bootstrap(): Promise<void> {
  app.listen(PORT, () => {
    console.log('[ms-movilidad] Listening on port ' + PORT);
  });

  try {
    await initDataSource();
    await repository.ensureSeeded();
  } catch (error) {
    console.error('[ms-movilidad] DB init warning (usando fallback en memoria):', error);
  }
}

void bootstrap();
