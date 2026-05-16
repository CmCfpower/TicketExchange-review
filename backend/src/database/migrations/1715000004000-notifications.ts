import { MigrationInterface, QueryRunner } from 'typeorm'

export class Notifications1715000004000 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE notifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type VARCHAR(100) NOT NULL,
        title VARCHAR(255) NOT NULL,
        body TEXT,
        payload JSONB,
        is_read BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `)

    await qr.query(`CREATE INDEX idx_notifications_user ON notifications(user_id)`)
    await qr.query(`CREATE INDEX idx_notifications_unread ON notifications(user_id, is_read) WHERE is_read = false`)
    await qr.query(`CREATE INDEX idx_notifications_created ON notifications(created_at DESC)`)
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS notifications`)
  }
}
