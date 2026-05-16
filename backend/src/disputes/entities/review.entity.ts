import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, ManyToOne, JoinColumn, Unique,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'
import { Transaction } from '../../transactions/entities/transaction.entity'

@Entity('reviews')
@Unique(['transactionId', 'authorId'])
export class Review {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ name: 'transaction_id' })
  transactionId: string

  @ManyToOne(() => Transaction, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'transaction_id' })
  transaction: Transaction

  @Column({ name: 'author_id' })
  authorId: string

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'author_id' })
  author: User

  @Column({ name: 'target_id' })
  targetId: string

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'target_id' })
  target: User

  @Column({ type: 'smallint' })
  score: number

  @Column({ type: 'text', nullable: true })
  text: string

  @Column({ default: false, name: 'is_visible' })
  isVisible: boolean

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date
}
