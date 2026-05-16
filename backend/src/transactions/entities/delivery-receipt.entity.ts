import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, ManyToOne, JoinColumn,
} from 'typeorm'
import { Transaction } from './transaction.entity'

@Entity('delivery_receipts')
export class DeliveryReceipt {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ name: 'transaction_id' })
  transactionId: string

  @ManyToOne(() => Transaction, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'transaction_id' })
  transaction: Transaction

  @Column({ name: 'buyer_id' })
  buyerId: string

  @Column({ name: 'listing_id' })
  listingId: string

  @Column({ name: 'file_hash' })
  fileHash: string

  @Column({ length: 45, nullable: true })
  ip: string

  @Column({ type: 'text', nullable: true })
  event: string

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date
}
