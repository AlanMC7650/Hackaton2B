import express from 'express';
import { errorHandler, extractAuthContext } from '@urbanflow/shared';
import { initDataSource } from './config/data-source';
import { RutasController } from './controllers/rutas.controller';
import { RutasRepository } from './repositories/rutas.repository';
import { createRutasRouter } from './routes/rutas.routes';
import { RutasService } from './services/rutas.service';

const app = express();
const PORT = Number(process.env.PORT ?? 3002);

app.use(express.json());
app.use(extractAuthContext);

const repository = new RutasRepository();
const service = new RutasService(repository);
const controller = new RutasController(service);

app.get('/health', (_req, res) => {
  res.json({
    service: 'ms-rutas',
    hu: 'HU-04',
    owner: 'I2',
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.use('/', createRutasRouter(controller));
app.use(errorHandler);

async function bootstrap(): Promise<void> {
  app.listen(PORT, () => {
    console.log('[ms-rutas] Listening on port ' + PORT);
  });

  try {
    await initDataSource();
  } catch (error) {
    console.error('[ms-rutas] DB init warning:', error);
  }
}

void bootstrap();
