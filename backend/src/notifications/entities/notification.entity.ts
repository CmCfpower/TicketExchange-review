import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, ManyToOne, JoinColumn, Index,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'

export enum NotificationType {
  LISTING_PUBLISHED       = 'listing_published',
  PAYMENT_RECEIVED        = 'payment_received',
  TICKET_DELIVERED        = 'ticket_delivered',
  CONFIRM_REMINDER        = 'confirm_reminder',
  PAYOUT_85_SENT          = 'payout_85_sent',
  EVENT_REMINDER          = 'event_reminder',
  PAYOUT_15_SENT          = 'payout_15_sent',
  DISPUTE_OPENED          = 'dispute_opened',
  DISPUTE_RESOLVED        = 'dispute_resolved',
  ACCOUNT_BLOCKED         = 'account_blocked',
  EMAIL_CONFIRMED         = 'email_confirmed',
}

@Entity('notifications')
export class Notification {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Index()
  @Column({ name: 'user_id' })
  userId: string

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column({ length: 100 })
  type: string

  @Column({ length: 255 })
  title: string

  @Column({ type: 'text', nullable: true })
  body: string

  @Column({ type: 'jsonb', nullable: true })
  payload: Record<string, any>

  @Index()
  @Column({ default: false, name: 'is_read' })
  isRead: boolean

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date
}
