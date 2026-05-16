import { MigrationInterface, QueryRunner } from 'typeorm'

export class Disputes1715000003000 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TYPE dispute_reason AS ENUM ('not_scanned','wrong_event','not_delivered');
      CREATE TYPE dispute_status AS ENUM ('open','awaiting_seller','under_review','resolved');
      CREATE TYPE dispute_resolution AS ENUM ('refund_buyer','reject','refund_partial');
    `)

    await qr.query(`
      CREATE TABLE disputes (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        transaction_id UUID NOT NULL UNIQUE REFERENCES transactions(id) ON DELETE RESTRICT,
        initiator_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        reason dispute_reason NOT NULL,
        description TEXT,
        evidence_keys TEXT[] NOT NULL DEFAULT '{}',
        seller_response_keys TEXT[] NOT NULL DEFAULT '{}',
        status dispute_status NOT NULL DEFAULT 'open',
        resolution dispute_resolution,
        admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
        admin_comment TEXT,
        resolved_at TIMESTAMPTZ,
        evidence_deadline TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `)

    await qr.query(`
      CREATE TABLE reviews (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
        author_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        target_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        score SMALLINT NOT NULL CHECK (score BETWEEN 1 AND 5),
        text TEXT,
        is_visible BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (transaction_id, author_id)
      )
    `)

    await qr.query(`CREATE INDEX idx_disputes_status ON disputes(status)`)
    await qr.query(`CREATE INDEX idx_disputes_deadline ON disputes(evidence_deadline) WHERE status = 'open'`)
    await qr.query(`CREATE INDEX idx_reviews_transaction ON reviews(transaction_id)`)
    await qr.query(`CREATE INDEX idx_reviews_visible ON reviews(is_visible) WHERE is_visible = false`)
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS reviews`)
    await qr.query(`DROP TABLE IF EXISTS disputes`)
    await qr.query(`DROP TYPE IF EXISTS dispute_resolution`)
    await qr.query(`DROP TYPE IF EXISTS dispute_status`)
    await qr.query(`DROP TYPE IF EXISTS dispute_reason`)
  }
}
