import { MigrationInterface, QueryRunner } from 'typeorm'

export class Init1715000000000 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`)

    await qr.query(`
      CREATE TYPE user_role AS ENUM ('buyer','seller','both','admin');
      CREATE TYPE kyc_status AS ENUM ('none','basic','seller_basic','verified');
      CREATE TYPE blacklist_type AS ENUM ('phone','email','card_hash','file_hash');
    `)

    await qr.query(`
      CREATE TABLE users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        phone VARCHAR(20) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE,
        name VARCHAR(255),
        role user_role NOT NULL DEFAULT 'buyer',
        kyc_status kyc_status NOT NULL DEFAULT 'none',
        passport_encrypted TEXT,
        bank_details JSONB,
        rating_avg DECIMAL(3,2) NOT NULL DEFAULT 0,
        deals_count INT NOT NULL DEFAULT 0,
        dispute_count INT NOT NULL DEFAULT 0,
        is_blocked BOOLEAN NOT NULL DEFAULT false,
        email_verified_at TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `)

    await qr.query(`
      CREATE TABLE blacklist (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        type blacklist_type NOT NULL,
        value VARCHAR(512) NOT NULL,
        reason VARCHAR(500),
        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE(type, value)
      )
    `)

    await qr.query(`CREATE INDEX idx_users_phone ON users(phone)`)
    await qr.query(`CREATE INDEX idx_users_email ON users(email)`)
    await qr.query(`CREATE INDEX idx_blacklist_type_value ON blacklist(type, value)`)
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS blacklist`)
    await qr.query(`DROP TABLE IF EXISTS users`)
    await qr.query(`DROP TYPE IF EXISTS blacklist_type`)
    await qr.query(`DROP TYPE IF EXISTS kyc_status`)
    await qr.query(`DROP TYPE IF EXISTS user_role`)
  }
}
