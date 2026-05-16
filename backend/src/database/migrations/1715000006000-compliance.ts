import { MigrationInterface, QueryRunner } from 'typeorm'

export class Compliance1715000006000 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS consent_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS consent_ip VARCHAR(45)
    `)
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE users
        DROP COLUMN IF EXISTS consent_at,
        DROP COLUMN IF EXISTS consent_ip
    `)
  }
}
