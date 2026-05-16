import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn,
} from 'typeorm'

export enum UserRole {
  BUYER = 'buyer',
  SELLER = 'seller',
  BOTH = 'both',
  ADMIN = 'admin',
}

export enum KycStatus {
  NONE = 'none',
  BASIC = 'basic',
  SELLER_BASIC = 'seller_basic',
  VERIFIED = 'verified',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ length: 20, unique: true })
  phone: string

  @Column({ type: 'varchar', length: 255, unique: true, nullable: true })
  email: string | null

  @Column({ type: 'varchar', length: 255, nullable: true })
  name: string | null

  @Column({ type: 'enum', enum: UserRole, default: UserRole.BUYER })
  role: UserRole

  @Column({ type: 'enum', enum: KycStatus, default: KycStatus.NONE, name: 'kyc_status' })
  kycStatus: KycStatus

  @Column({ type: 'text', nullable: true, name: 'passport_encrypted' })
  passportEncrypted: string | null

  @Column({ type: 'jsonb', nullable: true, name: 'bank_details' })
  bankDetails: Record<string, string> | null

  @Column({ type: 'decimal', precision: 3, scale: 2, default: 0, name: 'rating_avg' })
  ratingAvg: number

  @Column({ default: 0, name: 'deals_count' })
  dealsCount: number

  @Column({ default: 0, name: 'dispute_count' })
  disputeCount: number

  @Column({ default: false, name: 'is_blocked' })
  isBlocked: boolean

  @Column({ default: false, name: 'is_suspicious_buyer' })
  isSuspiciousBuyer: boolean

  @Column({ type: 'timestamptz', nullable: true, name: 'consent_at' })
  consentAt: Date | null

  @Column({ type: 'varchar', length: 45, nullable: true, name: 'consent_ip' })
  consentIp: string | null

  @Column({ type: 'text', nullable: true, name: 'email_verified_at' })
  emailVerifiedAt: string

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date
}
