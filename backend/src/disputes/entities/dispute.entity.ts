import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, ManyToOne, JoinColumn, Index,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'
import { Transaction } from '../../transactions/entities/transaction.entity'

export enum DisputeReason {
  NOT_SCANNED = 'not_scanned',
  WRONG_EVENT = 'wrong_event',
  NOT_DELIVERED = 'not_delivered',
}

export enum DisputeStatus {
  OPEN = 'open',
  AWAITING_SELLER = 'awaiting_seller',
  UNDER_REVIEW = 'under_review',
  RESOLVED = 'resolved',
}

export enum DisputeResolution {
  REFUND_BUYER = 'refund_buyer',
  REJECT = 'reject',
  REFUND_PARTIAL = 'refund_partial',
}

@Entity('disputes')
export class Dispute {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Index({ unique: true })
  @Column({ name: 'transaction_id' })
  transactionId: string

  @ManyToOne(() => Transaction, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'transaction_id' })
  transaction: Transaction

  @Column({ name: 'initiator_id' })
  initiatorId: string

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'initiator_id' })
  initiator: User

  @Column({ type: 'enum', enum: DisputeReason })
  reason: DisputeReason

  @Column({ type: 'text', nullable: true })
  description: string

  @Column({ type: 'text', array: true, default: '{}', name: 'evidence_keys' })
  evidenceKeys: string[]

  @Column({ type: 'text', array: true, default: '{}', name: 'seller_response_keys' })
  sellerResponseKeys: string[]

  @Index()
  @Column({ type: 'enum', enum: DisputeStatus, default: DisputeStatus.OPEN })
  status: DisputeStatus

  @Column({ type: 'enum', enum: DisputeResolution, nullable: true })
  resolution: DisputeResolution

  @Column({ name: 'admin_id', nullable: true })
  adminId: string

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'admin_id' })
  admin: User

  @Column({ type: 'text', nullable: true, name: 'admin_comment' })
  adminComment: string | null

  @Column({ type: 'timestamptz', nullable: true, name: 'resolved_at' })
  resolvedAt: Date | null

  @Column({ type: 'timestamptz', name: 'evidence_deadline' })
  evidenceDeadline: Date

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date
}
