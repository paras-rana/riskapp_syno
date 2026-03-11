import 'dotenv/config';
import { INestApplication, Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const RISK_GRID_SEED_SQL = `
  INSERT INTO erm.risk_grid (severity, probability, band, color_hex)
  VALUES
    (1, 1, 'Low', '#2E7D32'),
    (1, 2, 'Low', '#2E7D32'),
    (1, 3, 'Low', '#2E7D32'),
    (1, 4, 'Low', '#2E7D32'),
    (1, 5, 'Low', '#2E7D32'),
    (2, 1, 'Low', '#2E7D32'),
    (2, 2, 'Low', '#2E7D32'),
    (2, 3, 'Low', '#2E7D32'),
    (2, 4, 'Medium', '#F9A825'),
    (2, 5, 'Medium', '#F9A825'),
    (3, 1, 'Low', '#2E7D32'),
    (3, 2, 'Low', '#2E7D32'),
    (3, 3, 'Medium', '#F9A825'),
    (3, 4, 'Medium', '#F9A825'),
    (3, 5, 'High', '#C62828'),
    (4, 1, 'Low', '#2E7D32'),
    (4, 2, 'Medium', '#F9A825'),
    (4, 3, 'Medium', '#F9A825'),
    (4, 4, 'High', '#C62828'),
    (4, 5, 'High', '#C62828'),
    (5, 1, 'Low', '#2E7D32'),
    (5, 2, 'Medium', '#F9A825'),
    (5, 3, 'High', '#C62828'),
    (5, 4, 'High', '#C62828'),
    (5, 5, 'High', '#C62828')
  ON CONFLICT (severity, probability) DO NOTHING
`;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  constructor() {
    // Prisma is configured for direct Postgres access via adapter.
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
      throw new Error('DATABASE_URL is not set in .env');
    }

    const adapter = new PrismaPg({ connectionString });

    super({ adapter });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    await this.ensureDatabaseSchema();
  }

  // Allows Nest to shut down cleanly after Prisma triggers beforeExit.
  enableShutdownHooks(app: INestApplication): void {
    process.on('beforeExit', () => {
      void app.close();
    });
  }

  private async ensureDatabaseSchema(): Promise<void> {
    await this.$executeRawUnsafe(`
      CREATE SCHEMA IF NOT EXISTS erm;

      CREATE TABLE IF NOT EXISTS erm.risks (
        risk_id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        category TEXT NOT NULL,
        department TEXT,
        owner_name TEXT,
        owner_email TEXT,
        status TEXT NOT NULL DEFAULT 'Open',
        site_or_program TEXT,
        inherent_severity INTEGER NOT NULL,
        inherent_probability INTEGER NOT NULL,
        residual_severity INTEGER,
        residual_probability INTEGER,
        inherent_score INTEGER GENERATED ALWAYS AS (inherent_severity * inherent_probability) STORED,
        residual_score INTEGER GENERATED ALWAYS AS (residual_severity * residual_probability) STORED,
        residual_notes TEXT,
        last_reassessed_at TIMESTAMP(6),
        next_review_due DATE,
        created_at TIMESTAMP(6) NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP(6) NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS erm.mitigations (
        mitigation_id TEXT PRIMARY KEY,
        risk_id TEXT NOT NULL REFERENCES erm.risks (risk_id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        description TEXT,
        status TEXT NOT NULL DEFAULT 'Planned',
        mitigation_owner_name TEXT,
        mitigation_owner_email TEXT,
        start_date DATE,
        due_date DATE,
        completed_date DATE,
        impacts_severity BOOLEAN NOT NULL DEFAULT FALSE,
        impacts_probability BOOLEAN NOT NULL DEFAULT FALSE,
        confidence_level TEXT,
        control_type TEXT,
        estimated_cost NUMERIC(12, 2),
        plan_url TEXT,
        notes TEXT,
        created_at TIMESTAMP(6) NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP(6) NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS erm.risk_assessments (
        assessment_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        risk_id TEXT NOT NULL REFERENCES erm.risks (risk_id) ON DELETE CASCADE,
        assessment_type TEXT NOT NULL,
        severity INTEGER NOT NULL,
        probability INTEGER NOT NULL,
        score INTEGER GENERATED ALWAYS AS (severity * probability) STORED,
        assessed_by TEXT,
        assessed_at TIMESTAMP(6) NOT NULL DEFAULT NOW(),
        notes TEXT
      );

      CREATE TABLE IF NOT EXISTS erm.risk_grid (
        severity INTEGER NOT NULL,
        probability INTEGER NOT NULL,
        cell_key INTEGER GENERATED ALWAYS AS ((severity * 100) + probability) STORED,
        score INTEGER GENERATED ALWAYS AS (severity * probability) STORED,
        band TEXT NOT NULL,
        color_hex TEXT NOT NULL,
        PRIMARY KEY (severity, probability)
      );

      CREATE INDEX IF NOT EXISTS idx_risks_category_status
        ON erm.risks (category, status);
      CREATE INDEX IF NOT EXISTS idx_risks_owner
        ON erm.risks (owner_name);
      CREATE INDEX IF NOT EXISTS idx_mitigations_risk
        ON erm.mitigations (risk_id);
      CREATE INDEX IF NOT EXISTS idx_mitigations_status
        ON erm.mitigations (status);
      CREATE INDEX IF NOT EXISTS idx_assessments_risk_date
        ON erm.risk_assessments (risk_id, assessed_at DESC);
    `);

    await this.$executeRawUnsafe(RISK_GRID_SEED_SQL);
  }
}
