import {
  Injectable, NotFoundException, ConflictException, ForbiddenException,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { ILike, Repository } from 'typeorm'
import { ConfigService } from '@nestjs/config'
import * as CryptoJS from 'crypto-js'
import { User, KycStatus, UserRole } from './entities/user.entity'
import { BlacklistEntry, BlacklistType } from './entities/blacklist.entity'
import { Transaction } from '../transactions/entities/transaction.entity'
import { Review } from '../disputes/entities/review.entity'
import { BuyerKycDto } from './dto/buyer-kyc.dto'
import { SellerKycDto } from './dto/seller-kyc.dto'

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(BlacklistEntry) private readonly blacklistRepo: Repository<BlacklistEntry>,
    @InjectRepository(Transaction) private readonly txRepo: Repository<Transaction>,
    @InjectRepository(Review) private readonly reviewRepo: Repository<Review>,
    private readonly cfg: ConfigService,
  ) {}

  async findById(id: string): Promise<User> {
    const user = await this.usersRepo.findOne({ where: { id } })
    if (!user) throw new NotFoundException('Пользователь не найден')
    return user
  }

  async findByPhone(phone: string): Promise<User | null> {
    return this.usersRepo.findOne({ where: { phone } })
  }

  async findOrCreate(phone: string): Promise<User> {
    let user = await this.findByPhone(phone)
    if (!user) {
      user = this.usersRepo.create({ phone })
      await this.usersRepo.save(user)
    }
    return user
  }

  async isInBlacklist(type: BlacklistType, value: string): Promise<boolean> {
    const entry = await this.blacklistRepo.findOne({ where: { type, value } })
    return !!entry
  }

  async updateBuyerKyc(userId: string, dto: BuyerKycDto): Promise<User> {
    const user = await this.findById(userId)

    const emailTaken = await this.usersRepo.findOne({
      where: { email: dto.email },
    })
    if (emailTaken && emailTaken.id !== userId) {
      throw new ConflictException('Email уже используется')
    }

    if (await this.isInBlacklist(BlacklistType.EMAIL, dto.email)) {
      throw new ForbiddenException('Email заблокирован')
    }

    user.name = dto.name
    user.email = dto.email
    if (user.kycStatus === KycStatus.NONE) {
      user.kycStatus = KycStatus.BASIC
    }
    return this.usersRepo.save(user)
  }

  async updateSellerKyc(userId: string, dto: SellerKycDto): Promise<User> {
    const user = await this.findById(userId)

    if (await this.isInBlacklist(BlacklistType.EMAIL, dto.email)) {
      throw new ForbiddenException('Email заблокирован')
    }

    const emailTaken = await this.usersRepo.findOne({ where: { email: dto.email } })
    if (emailTaken && emailTaken.id !== userId) {
      throw new ConflictException('Email уже используется')
    }

    const key = this.cfg.get<string>('ENCRYPTION_KEY') ?? ''
    const passportRaw = `${dto.passportSeries}${dto.passportNumber}`
    user.passportEncrypted = CryptoJS.AES.encrypt(passportRaw, key).toString()

    user.name = dto.name
    user.email = dto.email
    user.bankDetails = dto.bankDetails as any

    if ([KycStatus.NONE, KycStatus.BASIC].includes(user.kycStatus)) {
      user.kycStatus = KycStatus.SELLER_BASIC
    }
    if (user.role === UserRole.BUYER) {
      user.role = UserRole.BOTH
    }

    return this.usersRepo.save(user)
  }

  async getPublicProfile(id: string) {
    const user = await this.findById(id)
    const successRate = user.dealsCount > 0
      ? (user.dealsCount - user.disputeCount) / user.dealsCount
      : 0

    return {
      id: user.id,
      name: user.name,
      ratingAvg: user.ratingAvg,
      dealsCount: user.dealsCount,
      successRate: Math.round(successRate * 100) / 100,
      kycStatus: user.kycStatus,
      memberSince: user.createdAt?.toISOString().slice(0, 10),
    }
  }

  async save(user: User): Promise<User> {
    return this.usersRepo.save(user)
  }

  async recordConsent(userId: string, ip: string): Promise<void> {
    await this.usersRepo.update(userId, { consentAt: new Date(), consentIp: ip })
  }

  async exportData(userId: string) {
    const user = await this.findById(userId)

    const transactions = await this.txRepo.find({
      where: [{ buyerId: userId }, { sellerId: userId }],
      order: { createdAt: 'DESC' },
      take: 200,
    })

    const reviews = await this.reviewRepo.find({
      where: { authorId: userId },
      order: { createdAt: 'DESC' },
    })

    return {
      exportedAt: new Date().toISOString(),
      notice: 'Выгрузка персональных данных согласно ст. 14 152-ФЗ «О персональных данных»',
      profile: {
        id: user.id,
        phone: user.phone,
        email: user.email,
        name: user.name,
        kycStatus: user.kycStatus,
        ratingAvg: user.ratingAvg,
        dealsCount: user.dealsCount,
        disputeCount: user.disputeCount,
        consentAt: user.consentAt,
        memberSince: user.createdAt,
      },
      transactions: transactions.map(t => ({
        id: t.id,
        role: t.buyerId === userId ? 'buyer' : 'seller',
        status: t.status,
        grossAmount: t.grossAmount,
        nominalAmount: t.nominalAmount,
        platformFee: t.platformFee,
        eventDate: t.eventDate,
        createdAt: t.createdAt,
        confirmedAt: t.confirmedAt,
      })),
      reviews: reviews.map(r => ({
        id: r.id,
        score: r.score,
        text: r.text,
        isVisible: r.isVisible,
        createdAt: r.createdAt,
      })),
    }
  }

  async anonymize(userId: string): Promise<void> {
    const user = await this.findById(userId)
    // Анонимизация: сохраняем запись для бухгалтерской отчётности, обнуляем ПД
    const shortId = userId.replace(/-/g, '').slice(0, 16)
    user.phone = `DEL${shortId}`  // уникальный, помещается в VARCHAR(20)
    user.email = null
    user.name = 'Удалённый пользователь'
    user.passportEncrypted = null
    user.bankDetails = null
    user.isBlocked = true
    user.consentAt = null
    user.consentIp = null
    await this.usersRepo.save(user)
  }

  async adminSearchUsers(query = '') {
    const q = query.trim()
    const where = q
      ? [
        { phone: ILike(`%${q}%`) },
        { email: ILike(`%${q}%`) },
        { name: ILike(`%${q}%`) },
      ]
      : undefined

    const users = await this.usersRepo.find({
      where,
      order: { createdAt: 'DESC' },
      take: 50,
    })

    return Promise.all(users.map((user) => this.toAdminUser(user)))
  }

  async adminGetUser(id: string) {
    return this.toAdminUser(await this.findById(id))
  }

  async adminSetBlocked(id: string, blocked: boolean): Promise<User> {
    const user = await this.findById(id)
    user.isBlocked = blocked
    return this.usersRepo.save(user)
  }

  async adminGetBlacklist() {
    const entries = await this.blacklistRepo.find({
      relations: ['creator'],
      order: { createdAt: 'DESC' },
    })
    return entries.map((entry) => ({
      id: entry.id,
      type: entry.type,
      value: entry.value,
      reason: entry.reason,
      addedAt: entry.createdAt,
      addedBy: entry.creator?.name ?? entry.createdBy ?? 'admin',
    }))
  }

  async adminAddBlacklist(adminId: string, dto: { type: BlacklistType; value: string; reason: string }) {
    const entry = this.blacklistRepo.create({
      type: dto.type,
      value: dto.value,
      reason: dto.reason,
      createdBy: adminId,
    })
    await this.blacklistRepo.save(entry)
    return {
      id: entry.id,
      type: entry.type,
      value: entry.value,
      reason: entry.reason,
      addedAt: entry.createdAt,
      addedBy: adminId,
    }
  }

  async adminRemoveBlacklist(id: string): Promise<void> {
    const result = await this.blacklistRepo.delete(id)
    if (!result.affected) throw new NotFoundException('Blacklist entry not found')
  }

  private async toAdminUser(user: User) {
    const recentTransactions = await this.txRepo.find({
      where: [{ buyerId: user.id }, { sellerId: user.id }],
      relations: ['listing', 'buyer', 'seller'],
      order: { createdAt: 'DESC' },
      take: 5,
    })

    return {
      id: user.id,
      name: user.name ?? user.phone,
      phone: user.phone,
      email: user.email ?? undefined,
      role: user.role,
      kycStatus: user.kycStatus,
      blocked: user.isBlocked,
      blockedReason: user.isBlocked ? 'Blocked by admin' : undefined,
      createdAt: user.createdAt,
      disputeCount: user.disputeCount,
      recentTransactions: recentTransactions.map((tx) => ({
        id: tx.id,
        buyer: this.adminUserBrief(tx.buyer),
        seller: this.adminUserBrief(tx.seller),
        listing: { id: tx.listingId, title: tx.listing?.title ?? '' },
        amount: tx.grossAmount,
        commission: tx.platformFee,
        status: tx.status,
        createdAt: tx.createdAt,
      })),
    }
  }

  private adminUserBrief(user?: User) {
    return {
      id: user?.id ?? '',
      name: user?.name ?? user?.phone ?? '',
      phone: user?.phone ?? '',
    }
  }
}
