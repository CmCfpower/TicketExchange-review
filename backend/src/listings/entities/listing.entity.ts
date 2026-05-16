import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn,
  ManyToOne, JoinColumn, Index,
  Check, Unique,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'

export enum ListingStatus {
  DRAFT = 'draft',
  ACTIVE = 'active',
  RESERVED = 'reserved',
  SOLD = 'sold',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum ListingCategory {
  CONCERT = 'concert',
  SPORT = 'sport',
  THEATER = 'theater',
  STANDUP = 'standup',
  OTHER = 'other',
}

@Entity('listings')
@Unique(['sellerId', 'eventDate', 'venue'])
@Check('"sale_price" > 0')
@Check('"nominal_price" > 0')
export class Listing {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ name: 'seller_id' })
  sellerId: string

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'seller_id' })
  seller: User

  @Column({ length: 255 })
  title: string

  @Index()
  @Column({ type: 'timestamptz', name: 'event_date' })
  eventDate: Date

  @Column({ length: 255 })
  venue: string

  @Index()
  @Column({ length: 100 })
  city: string

  @Column({
    type: 'enum',
    enum: ListingCategory,
    default: ListingCategory.OTHER,
  })
  category: ListingCategory

  @Column({ length: 255, nullable: true, name: 'seat_info' })
  seatInfo: string

  @Column({ name: 'nominal_price' })
  nominalPrice: number

  @Index()
  @Column({ name: 'sale_price' })
  salePrice: number

  @Index()
  @Column({
    type: 'enum',
    enum: ListingStatus,
    default: ListingStatus.DRAFT,
  })
  status: ListingStatus

  @Column({ type: 'text', nullable: true, name: 'file_key' })
  fileKey: string

  @Column({ type: 'text', nullable: true, name: 'file_hash' })
  fileHash: string | null

  @Column({ type: 'timestamptz', nullable: true, name: 'reserved_until' })
  reservedUntil: Date | null

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date
}
