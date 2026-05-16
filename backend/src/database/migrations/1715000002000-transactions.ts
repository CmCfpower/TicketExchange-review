import { MigrationInterface, QueryRunner } from 'typeorm'

export class Transactions1715000002000 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TYPE transaction_status AS ENUM (
        'pending','escrow','delivered','confirmed',
        'completed','disputed','refunded','cancelled'
      )
    `)

    await qr.query(`
      CREATE TABLE transactions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE RESTRICT,
        buyer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        seller_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        gross_amount INT NOT NULL,
        nominal_amount INT NOT NULL,
        platform_fee INT NOT NULL,
        seller_payout_85 INT NOT NULL,
        seller_payout_15 INT NOT NULL,
        status transaction_status NOT NULL DEFAULT 'pending',
        yukassa_payment_id TEXT UNIQUE,
        delivery_at TIMESTAMPTZ,
        confirmed_at TIMESTAMPTZ,
        event_date TIMESTAMPTZ NOT NULL,
        claims_window_end TIMESTAMPTZ,
        payout_85_at TIMESTAMPTZ,
        payout_15_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `)

    await qr.query(`
      CREATE TABLE delivery_receipts (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
        buyer_id UUID NOT NULL,
        listing_id UUID NOT NULL,
        file_hash TEXT NOT NULL,
        ip VARCHAR(45),
        event TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `)

    await qr.query(`CREATE INDEX idx_tx_status ON transactions(status)`)
    await qr.query(`CREATE INDEX idx_tx_event_date ON transactions(event_date)`)
    await qr.query(`CREATE INDEX idx_tx_claims_window ON transactions(claims_window_end) WHERE status = 'confirmed'`)
    await qr.query(`CREATE INDEX idx_tx_delivery_at ON transactions(delivery_at) WHERE status = 'delivered'`)
    await qr.query(`CREATE INDEX idx_tx_buyer ON transactions(buyer_id)`)
    await qr.query(`CREATE INDEX idx_tx_seller ON transactions(seller_id)`)
    await qr.query(`CREATE INDEX idx_receipts_tx ON delivery_receipts(transaction_id)`)
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS delivery_receipts`)
    await qr.query(`DROP TABLE IF EXISTS transactions`)
    await qr.query(`DROP TYPE IF EXISTS transaction_status`)
  }
}
