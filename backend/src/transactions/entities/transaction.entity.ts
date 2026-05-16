import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, ManyToOne, JoinColumn, Index,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'
import { Listing } from '../../listings/entities/listing.entity'

export enum TransactionStatus {
  PENDING = 'pending',
  ESCROW = 'escrow',
  DELIVERED = 'delivered',
  CONFIRMED = 'confirmed',
  COMPLETED = 'completed',
  DISPUTED = 'disputed',
  REFUNDED = 'refunded',
  CANCELLED = 'cancelled',
}

@Entity('transactions')
export class Transaction {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ name: 'listing_id' })
  listingId: string

  @ManyToOne(() => Listing, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'listing_id' })
  listing: Listing

  @Column({ name: 'buyer_id' })
  buyerId: string

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'buyer_id' })
  buyer: User

  @Column({ name: 'seller_id' })
  sellerId: string

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'seller_id' })
  seller: User

  @Column({ name: 'gross_amount' })
  grossAmount: number

  @Column({ name: 'nominal_amount' })
  nominalAmount: number

  @Column({ name: 'platform_fee' })
  platformFee: number

  @Column({ name: 'seller_payout_85' })
  sellerPayout85: number

  @Column({ name: 'seller_payout_15' })
  sellerPayout15: number

  @Index()
  @Column({ type: 'enum', enum: TransactionStatus, default: TransactionStatus.PENDING })
  status: TransactionStatus

  @Column({ type: 'text', nullable: true, unique: true, name: 'yukassa_payment_id' })
  yukassaPaymentId: string

  @Column({ type: 'timestamptz', nullable: true, name: 'delivery_at' })
  deliveryAt: Date

  @Column({ type: 'timestamptz', nullable: true, name: 'confirmed_at' })
  confirmedAt: Date

  @Index()
  @Column({ type: 'timestamptz', name: 'event_date' })
  eventDate: Date

  @Index()
  @Column({ type: 'timestamptz', nullable: true, name: 'claims_window_end' })
  claimsWindowEnd: Date

  @Column({ type: 'timestamptz', nullable: true, name: 'payout_85_at' })
  payout85At: Date

  @Column({ type: 'timestamptz', nullable: true, name: 'payout_15_at' })
  payout15At: Date

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date
}
