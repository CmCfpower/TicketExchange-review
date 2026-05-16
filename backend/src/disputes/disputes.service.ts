import {
  Injectable, BadRequestException, ConflictException,
  NotFoundException, ForbiddenException, Logger,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, LessThan } from 'typeorm'
import { EventEmitter2 } from '@nestjs/event-emitter'
import { Dispute, DisputeStatus, DisputeResolution } from './entities/dispute.entity'
import { Review } from './entities/review.entity'
import { Transaction, TransactionStatus } from '../transactions/entities/transaction.entity'
import { DeliveryReceipt } from '../transactions/entities/delivery-receipt.entity'
import { User } from '../users/entities/user.entity'
import { StorageService } from '../storage/storage.service'
import { YukassaService } from '../payments/yukassa.service'
import { CreateDisputeDto } from './dto/create-dispute.dto'
import { ResolveDisputeDto } from './dto/resolve-dispute.dto'
import { CreateReviewDto } from './dto/create-review.dto'

const EVIDENCE_DEADLINE_HRS = 48
// SEC-004: Allowed MIME types for evidence files (photos, videos, PDFs)
const EVIDENCE_ALLOWED_MIME = new Set([
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'video/mp4', 'video/quicktime',
  'application/pdf',
])
const EVIDENCE_MAX_BYTES = 50 * 1024 * 1024 // 50 MB

@Injectable()
export class DisputesService {
  private readonly logger = new Logger(DisputesService.name)

  constructor(
    @InjectRepository(Dispute) private readonly disputeRepo: Repository<Dispute>,
    @InjectRepository(Review) private readonly reviewRepo: Repository<Review>,
    @InjectRepository(Transaction) private readonly txRepo: Repository<Transaction>,
    @InjectRepository(DeliveryReceipt) private readonly receiptRepo: Repository<DeliveryReceipt>,
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    private readonly storage: StorageService,
    private readonly yukassa: YukassaService,
    private readonly events: EventEmitter2,
  ) {}

  // ── POST /disputes ────────────────────────────
  async create(
    buyer: User,
    dto: CreateDisputeDto,
    file: Express.Multer.File,
  ): Promise<Dispute> {
    const tx = await this.txRepo.findOne({
      where: { id: dto.transactionId },
      relations: ['listing'],
    })
    if (!tx) throw new NotFoundException('Транзакция не найдена')
    if (tx.buyerId !== buyer.id) throw new ForbiddenException()

    const allowedStatuses: TransactionStatus[] = [
      TransactionStatus.CONFIRMED,
      TransactionStatus.COMPLETED,
      TransactionStatus.DELIVERED,
    ]
    if (!allowedStatuses.includes(tx.status)) {
      throw new BadRequestException('Претензия возможна только после подтверждения получения')
    }

    const now = new Date()
    if (tx.claimsWindowEnd && now > tx.claimsWindowEnd) {
      throw new BadRequestException('Окно претензий закрыто (прошло более 7 дней после события)')
    }

    const existing = await this.disputeRepo.findOne({ where: { transactionId: tx.id } })
    if (existing) throw new ConflictException('По этой транзакции уже открыта претензия')

    if (!file) throw new BadRequestException('Необходимо загрузить доказательство')

    const fileKey = this.storage.generateFileKey('disputes', file.originalname)
    await this.storage.uploadBuffer(fileKey, file.buffer, file.mimetype)

    const dispute = this.disputeRepo.create({
      transactionId: tx.id,
      initiatorId: buyer.id,
      reason: dto.reason,
      description: dto.description,
      evidenceKeys: [fileKey],
      evidenceDeadline: new Date(now.getTime() + EVIDENCE_DEADLINE_HRS * 60 * 60 * 1000),
      status: DisputeStatus.AWAITING_SELLER,
    })
    await this.disputeRepo.save(dispute)

    tx.status = TransactionStatus.DISPUTED
    await this.txRepo.save(tx)

    this.events.emit('dispute.opened', {
      buyerId: tx.buyerId,
      sellerId: tx.sellerId,
      listingTitle: tx.listing?.title ?? '',
    })

    return dispute
  }

  // ── GET /disputes/:id ─────────────────────────
  async findOne(id: string, userId: string): Promise<Dispute> {
    const dispute = await this.disputeRepo.findOne({
      where: { id },
      relations: ['transaction', 'initiator'],
    })
    if (!dispute) throw new NotFoundException()

    const tx = await this.txRepo.findOne({ where: { id: dispute.transactionId } })
    const isParty = tx?.buyerId === userId || tx?.sellerId === userId
    if (!isParty) throw new ForbiddenException()

    return dispute
  }

  // ── POST /disputes/:id/evidence ───────────────
  async uploadEvidence(
    id: string,
    buyerId: string,
    file: Express.Multer.File,
  ): Promise<Dispute> {
    const dispute = await this.findDisputeOrFail(id)
    const tx = await this.txRepo.findOne({ where: { id: dispute.transactionId } })
    if (tx?.buyerId !== buyerId) throw new ForbiddenException()

    const editable = [DisputeStatus.OPEN, DisputeStatus.AWAITING_SELLER]
    if (!editable.includes(dispute.status)) {
      throw new BadRequestException('Загрузка доказательств недоступна на этом этапе')
    }

    // SEC-004: Validate evidence file type and size
    if (!file) throw new BadRequestException('Файл доказательства обязателен')
    if (!EVIDENCE_ALLOWED_MIME.has(file.mimetype)) {
      throw new BadRequestException('Недопустимый тип файла. Разрешены: JPEG, PNG, GIF, WebP, MP4, MOV, PDF')
    }
    if (file.size > EVIDENCE_MAX_BYTES) {
      throw new BadRequestException('Файл слишком большой. Максимум 50 МБ')
    }

    const fileKey = this.storage.generateFileKey('disputes', file.originalname)
    await this.storage.uploadBuffer(fileKey, file.buffer, file.mimetype)

    dispute.evidenceKeys = [...dispute.evidenceKeys, fileKey]
    return this.disputeRepo.save(dispute)
  }

  // ── POST /disputes/:id/seller-response ────────
  async sellerResponse(
    id: string,
    sellerId: string,
    responseText: string,
    file?: Express.Multer.File,
  ): Promise<Dispute> {
    const dispute = await this.findDisputeOrFail(id)
    const tx = await this.txRepo.findOne({ where: { id: dispute.transactionId } })
    if (tx?.sellerId !== sellerId) throw new ForbiddenException()

    if (dispute.status !== DisputeStatus.AWAITING_SELLER) {
      throw new BadRequestException('Ответ продавца уже принят или спор закрыт')
    }

    if (file) {
      const fileKey = this.storage.generateFileKey('disputes', file.originalname)
      await this.storage.uploadBuffer(fileKey, file.buffer, file.mimetype)
      dispute.sellerResponseKeys = [...dispute.sellerResponseKeys, fileKey]
    }

    dispute.status = DisputeStatus.UNDER_REVIEW
    return this.disputeRepo.save(dispute)
  }

  // ── POST /admin/disputes/:id/resolve ─────────
  async resolve(id: string, admin: User, dto: ResolveDisputeDto): Promise<Dispute> {
    const dispute = await this.findDisputeOrFail(id)
    if (dispute.status === DisputeStatus.RESOLVED) {
      throw new ConflictException('Спор уже разрешён')
    }

    const tx = await this.txRepo.findOne({ where: { id: dispute.transactionId } })
    if (!tx) throw new NotFoundException()

    switch (dto.resolution) {
      case DisputeResolution.REFUND_BUYER:
        await this.yukassa.refundPayment(tx.yukassaPaymentId, tx.grossAmount)
        tx.status = TransactionStatus.REFUNDED
        await this.incrementDisputeCount(tx.sellerId)
        break

      case DisputeResolution.REJECT:
        await this.yukassa.capturePayment(tx.yukassaPaymentId, tx.sellerPayout15)
        tx.payout15At = new Date()
        tx.status = TransactionStatus.COMPLETED
        await this.incrementDisputeCount(tx.buyerId)
        break

      case DisputeResolution.REFUND_PARTIAL:
        // Возврат из комиссии платформы (до суммы platform_fee)
        await this.yukassa.refundPayment(tx.yukassaPaymentId, tx.platformFee)
        tx.status = TransactionStatus.COMPLETED
        break
    }

    await this.txRepo.save(tx)

    dispute.resolution = dto.resolution
    dispute.adminId = admin.id
    dispute.adminComment = dto.adminComment ?? null
    dispute.resolvedAt = new Date()
    dispute.status = DisputeStatus.RESOLVED
    await this.disputeRepo.save(dispute)

    this.events.emit('dispute.resolved', {
      buyerId: tx.buyerId,
      sellerId: tx.sellerId,
      listingTitle: tx.listing?.title ?? '',
      resolution: dto.resolution,
    })

    return dispute
  }

  // ── GET /admin/disputes ───────────────────────
  async findAll(filters: {
    status?: DisputeStatus
    page?: number
    limit?: number
  }) {
    const { status, page = 1, limit = 20 } = filters
    const qb = this.disputeRepo
      .createQueryBuilder('d')
      .leftJoinAndSelect('d.initiator', 'initiator')
      .leftJoinAndSelect('d.transaction', 'tx')
      .leftJoinAndSelect('tx.listing', 'listing')
      .leftJoinAndSelect('tx.buyer', 'buyer')
      .leftJoinAndSelect('tx.seller', 'seller')
    if (status) qb.where('d.status = :status', { status })
    qb.orderBy('d.created_at', 'DESC').skip((page - 1) * limit).take(limit)
    const [data, total] = await qb.getManyAndCount()
    const mapped = data.map((d) => this.toAdminDisputeListItem(d))
    return { data: mapped, meta: { total, page, limit } }
  }

  async adminFindOne(id: string) {
    const dispute = await this.disputeRepo.findOne({
      where: { id },
      relations: ['initiator', 'transaction', 'transaction.listing', 'transaction.buyer', 'transaction.seller'],
    })
    if (!dispute) throw new NotFoundException()

    const receipt = await this.receiptRepo.findOne({
      where: { transactionId: dispute.transactionId },
      order: { createdAt: 'DESC' },
    })

    return this.toAdminDispute(dispute, receipt ?? undefined)
  }

  // ── Reviews ───────────────────────────────────
  async createReview(author: User, dto: CreateReviewDto): Promise<Review> {
    const tx = await this.txRepo.findOne({ where: { id: dto.transactionId } })
    if (!tx) throw new NotFoundException('Транзакция не найдена')

    const isParty = tx.buyerId === author.id || tx.sellerId === author.id
    if (!isParty) throw new ForbiddenException()

    if (tx.status !== TransactionStatus.COMPLETED) {
      throw new BadRequestException('Отзыв доступен только после завершения сделки')
    }

    const existing = await this.reviewRepo.findOne({
      where: { transactionId: dto.transactionId, authorId: author.id },
    })
    if (existing) throw new ConflictException('Вы уже оставили отзыв по этой сделке')

    const targetId = tx.buyerId === author.id ? tx.sellerId : tx.buyerId

    const review = this.reviewRepo.create({
      transactionId: dto.transactionId,
      authorId: author.id,
      targetId,
      score: dto.score,
      text: dto.text,
      isVisible: false,
    })
    await this.reviewRepo.save(review)

    await this.tryRevealReviews(dto.transactionId)
    return review
  }

  async getTransactionReviews(transactionId: string, userId: string): Promise<Review[]> {
    const tx = await this.txRepo.findOne({ where: { id: transactionId } })
    if (!tx) throw new NotFoundException()
    const isParty = tx.buyerId === userId || tx.sellerId === userId
    if (!isParty) throw new ForbiddenException()

    return this.reviewRepo.find({ where: { transactionId } })
  }

  // ── Background jobs ───────────────────────────
  async autoCloseExpiredDisputes(): Promise<number> {
    const expired = await this.disputeRepo.find({
      where: {
        status: DisputeStatus.OPEN,
        evidenceDeadline: LessThan(new Date()),
      },
    })

    let count = 0
    for (const dispute of expired) {
      try {
        const tx = await this.txRepo.findOne({ where: { id: dispute.transactionId } })
        if (!tx) continue

        // Нет доказательств → автоотклонение
        if (dispute.evidenceKeys.length === 0) {
          await this.yukassa.capturePayment(tx.yukassaPaymentId, tx.sellerPayout15)
          tx.payout15At = new Date()
          tx.status = TransactionStatus.COMPLETED
          await this.txRepo.save(tx)

          dispute.resolution = DisputeResolution.REJECT
          dispute.status = DisputeStatus.RESOLVED
          dispute.resolvedAt = new Date()
          dispute.adminComment = 'Автозакрытие: покупатель не загрузил доказательства в течение 48 часов'
          await this.disputeRepo.save(dispute)
          count++
        } else {
          // Есть доказательства → переводим на рассмотрение
          dispute.status = DisputeStatus.AWAITING_SELLER
          await this.disputeRepo.save(dispute)
        }
      } catch (e) {
        this.logger.error(`autoCloseExpired failed for dispute ${dispute.id}`, e)
      }
    }
    return count
  }

  async revealExpiredReviews(): Promise<number> {
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    const hidden = await this.reviewRepo
      .createQueryBuilder('r')
      .leftJoin('r.transaction', 'tx')
      .where('r.is_visible = false')
      .andWhere('tx.created_at <= :cutoff', { cutoff })
      .getMany()

    if (!hidden.length) return 0

    for (const r of hidden) r.isVisible = true
    await this.reviewRepo.save(hidden)
    return hidden.length
  }

  async hasOpenDispute(transactionId: string): Promise<boolean> {
    const d = await this.disputeRepo.findOne({
      where: { transactionId, status: DisputeStatus.OPEN },
    })
    return !!d
  }

  // ── Private ───────────────────────────────────
  private async findDisputeOrFail(id: string): Promise<Dispute> {
    const d = await this.disputeRepo.findOne({ where: { id } })
    if (!d) throw new NotFoundException('Спор не найден')
    return d
  }

  private async tryRevealReviews(transactionId: string) {
    const reviews = await this.reviewRepo.find({ where: { transactionId } })
    if (reviews.length === 2) {
      for (const r of reviews) r.isVisible = true
      await this.reviewRepo.save(reviews)
    }
  }

  private async incrementDisputeCount(userId: string) {
    await this.usersRepo.increment({ id: userId }, 'disputeCount', 1)
    const user = await this.usersRepo.findOne({ where: { id: userId } })
    if (user && user.disputeCount >= 3 && !user.isSuspiciousBuyer) {
      await this.usersRepo.update(userId, { isSuspiciousBuyer: true })
    }
  }

  private toAdminDisputeListItem(dispute: Dispute) {
    const tx = dispute.transaction
    const listing = tx?.listing
    return {
      id: dispute.id,
      transactionId: dispute.transactionId,
      reason: dispute.reason,
      status: dispute.status,
      createdAt: dispute.createdAt,
      deadline: dispute.evidenceDeadline,
      buyer: this.userBrief(tx?.buyer ?? dispute.initiator),
      seller: this.userBrief(tx?.seller),
      listing: {
        id: listing?.id ?? tx?.listingId ?? '',
        title: listing?.title ?? '',
        price: listing?.salePrice ?? tx?.nominalAmount ?? 0,
        fileHash: listing?.fileHash ?? '',
      },
      totalAmount: tx?.grossAmount ?? 0,
      buyerEvidence: dispute.evidenceKeys,
      sellerResponse: dispute.sellerResponseKeys.length ? 'Seller evidence uploaded' : undefined,
      sellerFiles: dispute.sellerResponseKeys,
    }
  }

  private toAdminDispute(dispute: Dispute, receipt?: DeliveryReceipt) {
    const base = this.toAdminDisputeListItem(dispute)
    return {
      ...base,
      deliveryReceipt: receipt ? {
        ip: receipt.ip ?? '',
        timestamp: receipt.createdAt,
        deliveredHash: receipt.fileHash,
        fileHashMatch: receipt.fileHash === base.listing.fileHash,
      } : undefined,
    }
  }

  private userBrief(user?: User) {
    return {
      id: user?.id ?? '',
      name: user?.name ?? user?.phone ?? '',
      phone: user?.phone ?? '',
      disputeCount: user?.disputeCount ?? 0,
    }
  }
}
