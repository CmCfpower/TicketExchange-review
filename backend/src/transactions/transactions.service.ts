import {
  Injectable, BadRequestException, ConflictException,
  NotFoundException, ForbiddenException, Logger, HttpException, Inject,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Between, Repository, LessThan, IsNull } from 'typeorm'
import { EventEmitter2 } from '@nestjs/event-emitter'
import type Redis from 'ioredis'
import { REDIS_CLIENT } from '../redis/redis.module'
import { Transaction, TransactionStatus } from './entities/transaction.entity'
import { DeliveryReceipt } from './entities/delivery-receipt.entity'
import { ListingsService } from '../listings/listings.service'
import { ListingStatus } from '../listings/entities/listing.entity'
import { UsersService } from '../users/users.service'
import { StorageService } from '../storage/storage.service'
import { YukassaService } from '../payments/yukassa.service'
import { CreateTransactionDto } from './dto/create-transaction.dto'
import { User } from '../users/entities/user.entity'

const COMMISSION_RATE = 0.09   // 9% с покупателя
const PAYOUT_85_RATE = 0.85
const PAYOUT_15_RATE = 0.15
const BUY_VELOCITY_LIMIT = 5
const BUY_VELOCITY_TTL = 24 * 60 * 60  // 24h в секундах

@Injectable()
export class TransactionsService {
  private readonly logger = new Logger(TransactionsService.name)

  constructor(
    @InjectRepository(Transaction)
    private readonly txRepo: Repository<Transaction>,
    @InjectRepository(DeliveryReceipt)
    private readonly receiptRepo: Repository<DeliveryReceipt>,
    private readonly listingsService: ListingsService,
    private readonly usersService: UsersService,
    private readonly storageService: StorageService,
    private readonly yukassa: YukassaService,
    private readonly events: EventEmitter2,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  // ── POST /transactions ────────────────────────
  async create(buyer: User, dto: CreateTransactionDto) {
    await this.assertBuyVelocity(buyer.id)

    const listing = await this.listingsService.findByIdOrFail(dto.listingId)

    if (listing.status !== ListingStatus.ACTIVE) {
      throw new ConflictException('Объявление недоступно для покупки')
    }
    if (listing.sellerId === buyer.id) {
      throw new BadRequestException('Нельзя купить собственное объявление')
    }

    const nominalAmount = listing.salePrice
    const platformFee = Math.ceil(nominalAmount * COMMISSION_RATE)
    const grossAmount = nominalAmount + platformFee
    const sellerPayout85 = Math.floor(nominalAmount * PAYOUT_85_RATE)
    const sellerPayout15 = nominalAmount - sellerPayout85

    const tx = this.txRepo.create({
      listingId: listing.id,
      buyerId: buyer.id,
      sellerId: listing.sellerId,
      grossAmount,
      nominalAmount,
      platformFee,
      sellerPayout85,
      sellerPayout15,
      eventDate: listing.eventDate,
      claimsWindowEnd: new Date(listing.eventDate.getTime() + 7 * 24 * 60 * 60 * 1000),
      status: TransactionStatus.PENDING,
    })
    await this.txRepo.save(tx)

    const seller = await this.usersService.findById(listing.sellerId)
    const sellerYukassaId = (seller.bankDetails as any)?.yukassaAccountId ?? this.getDefaultYukassaId()

    // SEC-003: Always build returnUrl server-side — never trust client-provided redirects
    const returnUrl = `${process.env.FRONTEND_URL ?? 'http://localhost:5173'}/checkout/success`

    const payment = await this.yukassa.createPayment({
      transactionId: tx.id,
      grossAmount,
      sellerPayout85,
      sellerYukassaId,
      listingId: listing.id,
      returnUrl,
    })

    tx.yukassaPaymentId = payment.id
    await this.txRepo.save(tx)

    await this.listingsService.reserve(listing.id)

    // Инкремент velocity counter после успешной инициации покупки
    const buyKey = `buy:buyer:${buyer.id}`
    const buyCount = await this.redis.incr(buyKey)
    if (buyCount === 1) await this.redis.expire(buyKey, BUY_VELOCITY_TTL)

    return {
      transactionId: tx.id,
      paymentUrl: payment.confirmationUrl,
      reservedUntil: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    }
  }

  // ── GET /transactions/:id ─────────────────────
  async findOne(id: string, userId: string): Promise<Transaction> {
    const tx = await this.txRepo.findOne({ where: { id }, relations: ['listing'] })
    if (!tx) throw new NotFoundException('Транзакция не найдена')
    if (tx.buyerId !== userId && tx.sellerId !== userId) {
      throw new ForbiddenException()
    }
    return tx
  }

  async findMyPurchases(buyerId: string): Promise<Transaction[]> {
    return this.txRepo.find({
      where: { buyerId },
      relations: ['listing', 'seller'],
      order: { createdAt: 'DESC' },
    })
  }

  async findMyPayouts(sellerId: string) {
    const txs = await this.txRepo.find({
      where: { sellerId },
      relations: ['listing'],
      order: { createdAt: 'DESC' },
    })

    return txs.map((tx) => ({
      id: tx.id,
      transactionId: tx.id,
      listingTitle: tx.listing?.title ?? '',
      amount85: tx.sellerPayout85,
      reserve15: tx.sellerPayout15,
      reserveReleaseAt: tx.claimsWindowEnd?.toISOString(),
      status: tx.payout15At
        ? 'reserve_paid'
        : tx.payout85At
          ? 'reserve_pending'
          : 'pending',
      paidAt: tx.payout85At?.toISOString(),
    }))
  }

  // ── POST /transactions/:id/confirm-delivery ───
  async confirmDelivery(id: string, buyerId: string): Promise<Transaction> {
    const tx = await this.txRepo.findOne({ where: { id } })
    if (!tx) throw new NotFoundException()
    if (tx.buyerId !== buyerId) throw new ForbiddenException()
    if (tx.status !== TransactionStatus.DELIVERED) {
      throw new BadRequestException('Транзакция не в статусе DELIVERED')
    }
    return this.doConfirm(tx)
  }

  // ── POST /transactions/:id/deliver-ticket ─────
  async deliverTicket(id: string, sellerId: string): Promise<Transaction> {
    const tx = await this.txRepo.findOne({ where: { id }, relations: ['listing'] })
      ?? await this.txRepo.findOne({ where: { listingId: id, sellerId }, relations: ['listing'], order: { createdAt: 'DESC' } })
    if (!tx) throw new NotFoundException()
    if (tx.sellerId !== sellerId) throw new ForbiddenException()
    if (tx.status !== TransactionStatus.ESCROW) {
      throw new BadRequestException('Транзакция не в статусе ESCROW')
    }

    tx.status = TransactionStatus.DELIVERED
    tx.deliveryAt = new Date()
    await this.txRepo.save(tx)

    await this.receiptRepo.save(
      this.receiptRepo.create({
        transactionId: tx.id,
        buyerId: tx.buyerId,
        listingId: tx.listingId,
        fileHash: tx.listing?.fileHash ?? '',
        event: 'ticket_delivered',
      }),
    )

    this.events.emit('transaction.ticket_delivered', {
      buyerId: tx.buyerId,
      listingTitle: tx.listing?.title ?? '',
      transactionId: tx.id,
    })

    return tx
  }

  // ── GET /transactions/:id/ticket ──────────────
  async getTicketUrl(id: string, buyerId: string, ip: string) {
    const tx = await this.txRepo.findOne({ where: { id }, relations: ['listing'] })
    if (!tx) throw new NotFoundException()
    if (tx.buyerId !== buyerId) throw new ForbiddenException()

    const allowed = [
      TransactionStatus.DELIVERED,
      TransactionStatus.CONFIRMED,
      TransactionStatus.COMPLETED,
      TransactionStatus.DISPUTED,
    ]
    if (!allowed.includes(tx.status)) {
      throw new ForbiddenException('Файл ещё недоступен')
    }

    const fileKey = tx.listing?.fileKey
    if (!fileKey) throw new NotFoundException('Файл не найден')

    const downloadUrl = await this.storageService.getPresignedDownloadUrl(fileKey)

    await this.receiptRepo.save(
      this.receiptRepo.create({
        transactionId: tx.id,
        buyerId,
        listingId: tx.listingId,
        fileHash: tx.listing?.fileHash ?? '',
        ip,
        event: 'ticket_downloaded',
      }),
    )

    return {
      downloadUrl,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      fileHash: tx.listing?.fileHash,
    }
  }

  // ── Webhook handlers ──────────────────────────
  async handlePaymentSucceeded(yukassaPaymentId: string) {
    const tx = await this.txRepo.findOne({ where: { yukassaPaymentId } })
    if (!tx) {
      this.logger.warn(`payment.succeeded: транзакция не найдена для ${yukassaPaymentId}`)
      return
    }
    if (tx.status !== TransactionStatus.PENDING) return // идемпотентность

    tx.status = TransactionStatus.ESCROW
    await this.txRepo.save(tx)
    await this.listingsService.markSold(tx.listingId)

    const listing = await this.listingsService.findByIdOrFail(tx.listingId)
    this.events.emit('transaction.payment_received', {
      sellerId: tx.sellerId,
      listingTitle: listing.title,
      grossAmount: tx.grossAmount,
    })
  }

  async handlePaymentCancelled(yukassaPaymentId: string) {
    const tx = await this.txRepo.findOne({ where: { yukassaPaymentId } })
    if (!tx || tx.status !== TransactionStatus.PENDING) return

    tx.status = TransactionStatus.CANCELLED
    await this.txRepo.save(tx)

    const listing = await this.listingsService.findByIdOrFail(tx.listingId)
    if (listing.status === ListingStatus.RESERVED) {
      listing.status = ListingStatus.ACTIVE
      listing.reservedUntil = null
      await this.listingsService['listingsRepo']?.save(listing)
    }
  }

  async handleRefundSucceeded(yukassaPaymentId: string) {
    const tx = await this.txRepo.findOne({ where: { yukassaPaymentId } })
    if (!tx) return
    tx.status = TransactionStatus.REFUNDED
    await this.txRepo.save(tx)
  }

  // ── Background jobs ───────────────────────────
  async autoConfirmDelivered(): Promise<number> {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const txs = await this.txRepo.find({
      where: { status: TransactionStatus.DELIVERED, deliveryAt: LessThan(cutoff) },
    })
    for (const tx of txs) {
      try { await this.doConfirm(tx) } catch (e) {
        this.logger.error(`autoConfirm failed for ${tx.id}`, e)
      }
    }
    return txs.length
  }

  // Устанавливается DisputesModule после инициализации, чтобы избежать circular dependency
  private disputeChecker?: { hasOpenDispute(txId: string): Promise<boolean> }

  setDisputeChecker(checker: { hasOpenDispute(txId: string): Promise<boolean> }) {
    this.disputeChecker = checker
  }

  async payoutReserve(): Promise<number> {
    const now = new Date()
    const txs = await this.txRepo.find({
      where: {
        status: TransactionStatus.CONFIRMED,
        claimsWindowEnd: LessThan(now),
        payout15At: IsNull(),
      },
    })
    let count = 0
    for (const tx of txs) {
      try {
        // Блокировать выплату если есть открытый спор
        if (this.disputeChecker && await this.disputeChecker.hasOpenDispute(tx.id)) {
          this.logger.log(`payout15 skipped — open dispute for tx ${tx.id}`)
          continue
        }
        await this.yukassa.capturePayment(tx.yukassaPaymentId, tx.sellerPayout15)
        tx.payout15At = new Date()
        tx.status = TransactionStatus.COMPLETED
        await this.txRepo.save(tx)
        await this.listingsService.markCompleted(tx.listingId)
        count++
      } catch (e) {
        this.logger.error(`payout15 failed for ${tx.id}`, e)
      }
    }
    return count
  }

  async cancelExpiredPending(): Promise<number> {
    const cutoff = new Date(Date.now() - 15 * 60 * 1000)
    const txs = await this.txRepo.find({
      where: {
        status: TransactionStatus.PENDING,
        createdAt: LessThan(cutoff),
      },
    })
    for (const tx of txs) {
      try {
        if (tx.yukassaPaymentId) {
          await this.yukassa.cancelPayment(tx.yukassaPaymentId)
        }
        tx.status = TransactionStatus.CANCELLED
        await this.txRepo.save(tx)
      } catch (e) {
        this.logger.error(`cancelExpired failed for ${tx.id}`, e)
      }
    }
    return txs.length
  }

  // ── Admin helpers ─────────────────────────────
  async findAll(filters: { status?: TransactionStatus; dateFrom?: string; dateTo?: string; page?: number; limit?: number }) {
    const { status, dateFrom, dateTo, page = 1, limit = 20 } = filters
    const qb = this.txRepo.createQueryBuilder('t')
    if (status) qb.andWhere('t.status = :status', { status })
    if (dateFrom) qb.andWhere('t.created_at >= :dateFrom', { dateFrom })
    if (dateTo) qb.andWhere('t.created_at <= :dateTo', { dateTo })
    qb.orderBy('t.created_at', 'DESC').skip((page - 1) * limit).take(limit)
    const [data, total] = await qb.getManyAndCount()
    return { data, meta: { total, page, limit } }
  }

  async adminFindAll(filters: { status?: TransactionStatus; from?: string; to?: string; userId?: string }) {
    const { status, from, to, userId } = filters
    const qb = this.txRepo
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.buyer', 'buyer')
      .leftJoinAndSelect('t.seller', 'seller')
      .leftJoinAndSelect('t.listing', 'listing')
      .orderBy('t.created_at', 'DESC')
      .take(100)

    if (status) qb.andWhere('t.status = :status', { status })
    if (from) qb.andWhere('t.created_at >= :from', { from })
    if (to) qb.andWhere('t.created_at <= :to', { to })
    if (userId) qb.andWhere('(t.buyer_id = :userId OR t.seller_id = :userId)', { userId })

    const txs = await qb.getMany()
    return txs.map((tx) => this.toAdminTransaction(tx))
  }

  async adminStats() {
    const now = new Date()
    const today = new Date(now)
    today.setHours(0, 0, 0, 0)
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

    const [activeListingRows, transactionsToday, transactionsWeek, openDisputeRows] = await Promise.all([
      this.txRepo.query(
        'SELECT count(*)::int AS count FROM listings WHERE status = $1',
        [ListingStatus.ACTIVE],
      ),
      this.txRepo.count({ where: { createdAt: Between(today, now) } }),
      this.txRepo.count({ where: { createdAt: Between(weekAgo, now) } }),
      this.txRepo.query(
        'SELECT count(*)::int AS count FROM disputes WHERE status = ANY($1)',
        [['open', 'awaiting_seller', 'under_review']],
      ),
    ])

    const revenueRows = await this.txRepo
      .createQueryBuilder('t')
      .select('COALESCE(SUM(t.platform_fee), 0)', 'revenue')
      .where('t.created_at >= :monthAgo', { monthAgo })
      .andWhere('t.status NOT IN (:...excluded)', { excluded: [TransactionStatus.CANCELLED, TransactionStatus.REFUNDED] })
      .getRawOne<{ revenue: string }>()

    return {
      activeListings: Number(activeListingRows?.[0]?.count ?? 0),
      transactionsToday,
      transactionsWeek,
      openDisputes: Number(openDisputeRows?.[0]?.count ?? 0),
      monthRevenue: Number(revenueRows?.revenue ?? 0),
    }
  }

  async adminChartData() {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const txRows = await this.txRepo.query(
      `SELECT to_char(created_at::date, 'YYYY-MM-DD') AS date, count(*)::int AS value
       FROM transactions
       WHERE created_at >= $1
       GROUP BY created_at::date
       ORDER BY created_at::date`,
      [since],
    )
    const disputeRows = await this.txRepo.query(
      `SELECT to_char(created_at::date, 'YYYY-MM-DD') AS date, count(*)::int AS value
       FROM disputes
       WHERE created_at >= $1
       GROUP BY created_at::date
       ORDER BY created_at::date`,
      [since],
    )
    return { transactions: txRows, disputes: disputeRows }
  }

  private toAdminTransaction(tx: Transaction) {
    return {
      id: tx.id,
      buyer: this.adminUserBrief(tx.buyer),
      seller: this.adminUserBrief(tx.seller),
      listing: { id: tx.listingId, title: tx.listing?.title ?? '' },
      amount: tx.grossAmount,
      commission: tx.platformFee,
      status: tx.status,
      createdAt: tx.createdAt,
    }
  }

  private adminUserBrief(user?: User) {
    return {
      id: user?.id ?? '',
      name: user?.name ?? user?.phone ?? '',
      phone: user?.phone ?? '',
    }
  }

  async forcePayout(id: string, payoutType: 'payout_85' | 'payout_15') {
    const tx = await this.txRepo.findOne({ where: { id } })
    if (!tx) throw new NotFoundException()
    if (payoutType === 'payout_85') {
      await this.yukassa.capturePayment(tx.yukassaPaymentId, tx.sellerPayout85)
      tx.payout85At = new Date()
      tx.status = TransactionStatus.CONFIRMED
    } else {
      await this.yukassa.capturePayment(tx.yukassaPaymentId, tx.sellerPayout15)
      tx.payout15At = new Date()
      tx.status = TransactionStatus.COMPLETED
    }
    return this.txRepo.save(tx)
  }

  async markDisputed(id: string): Promise<Transaction> {
    const tx = await this.txRepo.findOne({ where: { id } })
    if (!tx) throw new NotFoundException()
    tx.status = TransactionStatus.DISPUTED
    return this.txRepo.save(tx)
  }

  // ── Private ───────────────────────────────────
  private async assertBuyVelocity(buyerId: string) {
    const key = `buy:buyer:${buyerId}`
    const count = await this.redis.get(key)
    if (count && Number(count) >= BUY_VELOCITY_LIMIT) {
      const ttl = await this.redis.ttl(key)
      throw new HttpException(
        { statusCode: 429, message: 'Превышен лимит покупок за 24 часа. Повторите позже.', retryAfter: ttl },
        429,
      )
    }
  }

  private async doConfirm(tx: Transaction): Promise<Transaction> {
    await this.yukassa.capturePayment(tx.yukassaPaymentId, tx.sellerPayout85)
    tx.status = TransactionStatus.CONFIRMED
    tx.confirmedAt = new Date()
    tx.payout85At = new Date()
    await this.txRepo.save(tx)

    const listing = await this.listingsService.findByIdOrFail(tx.listingId)
    this.events.emit('transaction.payout_85', {
      sellerId: tx.sellerId,
      listingTitle: listing.title,
      amount: tx.sellerPayout85,
    })

    return tx
  }

  private getDefaultYukassaId(): string {
    return this.yukassa['cfg']?.get('YUKASSA_DEFAULT_SELLER_ID') ?? '000000'
  }
}
