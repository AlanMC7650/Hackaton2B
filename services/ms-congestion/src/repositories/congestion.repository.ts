import { AppDataSource, initDataSource } from '../config/data-source';
import { PrediccionCongestion } from '../entities/PrediccionCongestion.entity';
import { ReenrutamientoBus } from '../entities/ReenrutamientoBus.entity';

export class CongestionRepository {
  private async ensureReady(): Promise<boolean> {
    if (AppDataSource.isInitialized) return true;
    try {
      await initDataSource();
      return AppDataSource.isInitialized;
    } catch {
      return false;
    }
  }

  async savePrediction(entity: PrediccionCongestion): Promise<PrediccionCongestion | null> {
    if (!(await this.ensureReady())) return null;
    return AppDataSource.getRepository(PrediccionCongestion).save(entity);
  }

  async saveReroute(entity: ReenrutamientoBus): Promise<ReenrutamientoBus | null> {
    if (!(await this.ensureReady())) return null;
    return AppDataSource.getRepository(ReenrutamientoBus).save(entity);
  }

  async findLatestPredictionsByCorridor(): Promise<PrediccionCongestion[]> {
    if (!(await this.ensureReady())) return [];
    const rows = (await AppDataSource.query(`
      SELECT DISTINCT ON (corredor_id)
        id,
        calculado_en AS "calculadoEn",
        corredor_id AS "corredorId",
        corredor_nombre AS "corredorNombre",
        horizonte_minutos AS "horizonteMinutos",
        indice_congestion_previsto::float AS "indiceCongestionPrevisto",
        velocidad_actual_kmh::float AS "velocidadActualKmh",
        velocidad_historica_kmh::float AS "velocidadHistoricaKmh",
        severidad,
        alerta_publicada AS "alertaPublicada"
      FROM predicciones_congestion
      ORDER BY corredor_id, calculado_en DESC;
    `)) as PrediccionCongestion[];
    return rows;
  }

  async findRecentPredictions(limit = 40, corredorId?: string): Promise<PrediccionCongestion[]> {
    if (!(await this.ensureReady())) return [];
    return AppDataSource.getRepository(PrediccionCongestion).find({
      where: corredorId ? { corredorId } : undefined,
      order: { calculadoEn: 'DESC' },
      take: limit,
    });
  }

  async findRecentReroutes(limit = 40, corredorId?: string): Promise<ReenrutamientoBus[]> {
    if (!(await this.ensureReady())) return [];
    return AppDataSource.getRepository(ReenrutamientoBus).find({
      where: corredorId ? { corredorOrigenId: corredorId } : undefined,
      order: { publicadoEn: 'DESC' },
      take: limit,
    });
  }

  async getLatencyStats(): Promise<{
    total: number;
    promedioMs: number;
    maxMs: number;
    porcentajeBajo10s: number;
  }> {
    if (!(await this.ensureReady())) {
      return { total: 0, promedioMs: 0, maxMs: 0, porcentajeBajo10s: 100 };
    }
    const [row] = (await AppDataSource.query(`
      SELECT
        COUNT(*)::int AS total,
        COALESCE(ROUND(AVG(latencia_ms)), 0)::int AS "promedioMs",
        COALESCE(MAX(latencia_ms), 0)::int AS "maxMs",
        COALESCE(
          ROUND(100.0 * COUNT(*) FILTER (WHERE latencia_ms < 10000) / NULLIF(COUNT(*), 0), 1),
          100
        )::float AS "porcentajeBajo10s"
      FROM reenrutamientos_bus;
    `)) as Array<{
      total: number;
      promedioMs: number;
      maxMs: number;
      porcentajeBajo10s: number;
    }>;
    return row ?? { total: 0, promedioMs: 0, maxMs: 0, porcentajeBajo10s: 100 };
  }
}
