import { MigrationInterface, QueryRunner } from 'typeorm'

export class Listings1715000001000 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TYPE listing_status AS ENUM (
        'draft', 'active', 'reserved', 'sold', 'completed', 'cancelled'
      );
      CREATE TYPE listing_category AS ENUM (
        'concert', 'sport', 'theater', 'standup', 'other'
      );
    `)

    await qr.query(`
      CREATE TABLE listings (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        seller_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        title VARCHAR(255) NOT NULL,
        event_date TIMESTAMPTZ NOT NULL,
        venue VARCHAR(255) NOT NULL,
        city VARCHAR(100) NOT NULL,
        category listing_category NOT NULL DEFAULT 'other',
        seat_info VARCHAR(255),
        nominal_price INT NOT NULL CHECK (nominal_price > 0),
        sale_price INT NOT NULL CHECK (sale_price > 0),
        status listing_status NOT NULL DEFAULT 'draft',
        file_key TEXT,
        file_hash TEXT,
        reserved_until TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT price_cap CHECK (sale_price <= FLOOR(nominal_price * 1.15)),
        UNIQUE (seller_id, event_date, venue)
      )
    `)

    await qr.query(`CREATE INDEX idx_listings_status ON listings(status)`)
    await qr.query(`CREATE INDEX idx_listings_event_date ON listings(event_date)`)
    await qr.query(`CREATE INDEX idx_listings_city ON listings(city)`)
    await qr.query(`CREATE INDEX idx_listings_sale_price ON listings(sale_price)`)
    await qr.query(`CREATE INDEX idx_listings_file_hash ON listings(file_hash)`)
    await qr.query(`CREATE INDEX idx_listings_reserved_until ON listings(reserved_until) WHERE status = 'reserved'`)
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS listings`)
    await qr.query(`DROP TYPE IF EXISTS listing_category`)
    await qr.query(`DROP TYPE IF EXISTS listing_status`)
  }
}
