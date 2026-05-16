import { MigrationInterface, QueryRunner } from 'typeorm'

export class Antifraud1715000005000 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS is_suspicious_buyer BOOLEAN NOT NULL DEFAULT false
    `)
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_users_suspicious ON users(is_suspicious_buyer) WHERE is_suspicious_buyer = true`)
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP INDEX IF EXISTS idx_users_suspicious`)
    await qr.query(`ALTER TABLE users DROP COLUMN IF EXISTS is_suspicious_buyer`)
  }
}
