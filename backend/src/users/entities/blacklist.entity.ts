import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, ManyToOne, JoinColumn,
} from 'typeorm'
import { User } from './user.entity'

export enum BlacklistType {
  PHONE = 'phone',
  EMAIL = 'email',
  CARD_HASH = 'card_hash',
  FILE_HASH = 'file_hash',
}

@Entity('blacklist')
export class BlacklistEntry {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'enum', enum: BlacklistType })
  type: BlacklistType

  @Column({ length: 512 })
  value: string

  @Column({ length: 500, nullable: true })
  reason: string

  @Column({ name: 'created_by', nullable: true })
  createdBy: string

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by' })
  creator: User

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date
}
