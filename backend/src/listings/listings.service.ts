import {
  Injectable, BadRequestException, ConflictException,
  NotFoundException, ForbiddenException, HttpException, Inject,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Brackets, Repository, LessThan, In } from 'typeorm'
import { createHash } from 'crypto'
import type Redis from 'ioredis'
import { REDIS_CLIENT } from '../redis/redis.module'
import { Listing, ListingStatus } from './entities/listing.entity'
import { User, UserRole, KycStatus } from '../users/entities/user.entity'
import { StorageService } from '../storage/storage.service'
import { CreateListingDto } from './dto/create-listing.dto'
import { ListingsFilterDto } from './dto/listings-filter.dto'

const PRICE_CAP = 1.15
const ALLOWED_MIME = ['application/pdf', 'image/jpeg', 'image/png']
const MAX_FILE_BYTES = 10 * 1024 * 1024 // 10 MB
const LISTING_VELOCITY_LIMIT = 5
const LISTING_VELOCITY_TTL = 24 * 60 * 60  // 24h в секундах
const SELLER_BASIC_MAX_LISTINGS = 5

@Injectable()
export class ListingsService {
  constructor(
    @InjectRepository(Listing)
    private readonly listingsRepo: Repository<Listing>,
    private readonly storage: StorageService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  // ── Create ────────────────────────────────────
  async create(
    seller: User,
    dto: CreateListingDto,
    file: Express.Multer.File,
  ): Promise<{ listing: Listing; uploadUrl: string }> {
    this.assertSellerKyc(seller)
    await this.assertListingVelocity(seller.id)
    await this.assertSellerBasicLimit(seller)
    this.assertFileValid(file)
    this.assertPrice(dto.salePrice, dto.nominalPrice)

    const fileHash = this.sha256(file.buffer)
    await this.assertHashUnique(fileHash)
    await this.assertNoDuplicate(seller.id, dto.eventDate, dto.venue)

    const fileKey = this.storage.generateFileKey('tickets', file.originalname)
    const uploadUrl = await this.storage.getPresignedUploadUrl(fileKey, file.mimetype)

    const listing = this.listingsRepo.create({
      sellerId: seller.id,
      title: dto.title,
      eventDate: new Date(dto.eventDate),
      venue: dto.venue,
      city: dto.city,
      category: dto.category,
      seatInfo: dto.seatInfo,
      nominalPrice: dto.nominalPrice,
      salePrice: dto.salePrice,
      fileKey,
      fileHash,
      status: ListingStatus.DRAFT,
    })

    await this.listingsRepo.save(listing)

    // Инкремент velocity counter после успешного создания
    const velocityKey = `listing:user:${seller.id}`
    const count = await this.redis.incr(velocityKey)
    if (count === 1) await this.redis.expire(velocityKey, LISTING_VELOCITY_TTL)

    return { listing, uploadUrl }
  }

  // ── Confirm upload (DRAFT → ACTIVE) ──────────
  async confirmUpload(id: string, sellerId: string): Promise<Listing> {
    const listing = await this.findByIdOrFail(id)

    if (listing.sellerId !== sellerId) throw new ForbiddenException()
    if (listing.status !== ListingStatus.DRAFT) {
      throw new BadRequestException('Объявление не в статусе DRAFT')
    }

    const exists = await this.storage.fileExists(listing.fileKey)
    if (!exists) {
      throw new BadRequestException('Файл ещё не загружен в хранилище')
    }

    listing.status = ListingStatus.ACTIVE
    return this.listingsRepo.save(listing)
  }

  // ── Catalog ───────────────────────────────────
  async findAll(filter: ListingsFilterDto) {
    const { page = 1, limit = 20, category, city, dateFrom, dateTo, priceMin, priceMax } = filter
    const qb = this.listingsRepo
      .createQueryBuilder('l')
      .leftJoinAndSelect('l.seller', 'seller')
      .where('l.status = :status', { status: ListingStatus.ACTIVE })

    if (category) qb.andWhere('l.category = :category', { category })
    if (city) qb.andWhere('l.city ILIKE :city', { city: `%${city}%` })
    if (dateFrom) qb.andWhere('l.event_date >= :dateFrom', { dateFrom })
    if (dateTo) qb.andWhere('l.event_date <= :dateTo', { dateTo })
    if (priceMin != null) qb.andWhere('l.sale_price >= :priceMin', { priceMin })
    if (priceMax != null) qb.andWhere('l.sale_price <= :priceMax', { priceMax })

    qb.orderBy('l.created_at', 'DESC')
    qb.skip((page - 1) * limit).take(limit)

    const [data, total] = await qb.getManyAndCount()

    return {
      data: data.map(l => this.toPublic(l)),
      meta: { total, page, limit },
    }
  }

  async findMine(sellerId: string): Promise<Listing[]> {
    return this.listingsRepo.find({
      where: { sellerId },
      relations: ['seller'],
      order: { createdAt: 'DESC' },
    })
  }

  // ── Get one ───────────────────────────────────
  async findOne(id: string): Promise<Listing> {
    const listing = await this.listingsRepo.findOne({
      where: { id },
      relations: ['seller'],
    })
    if (!listing) throw new NotFoundException('Объявление не найдено')
    return listing
  }

  // ── Delete ────────────────────────────────────
  async remove(id: string, user: User): Promise<void> {
    const listing = await this.findByIdOrFail(id)

    const isOwner = listing.sellerId === user.id
    const isAdmin = user.role === UserRole.ADMIN

    if (!isOwner && !isAdmin) throw new ForbiddenException()

    if (![ListingStatus.ACTIVE, ListingStatus.DRAFT].includes(listing.status)) {
      throw new ConflictException(
        `Нельзя снять объявление в статусе ${listing.status}`,
      )
    }

    listing.status = ListingStatus.CANCELLED
    await this.listingsRepo.save(listing)
  }

  // ── Presigned upload URL ──────────────────────
  async getPresignedUploadUrl(
    id: string,
    sellerId: string,
    filename: string,
    contentType: string,
    size: number,
  ) {
    const listing = await this.findByIdOrFail(id)
    if (listing.sellerId !== sellerId) throw new ForbiddenException()

    if (!ALLOWED_MIME.includes(contentType)) {
      throw new BadRequestException('Разрешены только PDF, JPG, PNG')
    }
    if (size > MAX_FILE_BYTES) {
      throw new BadRequestException('Файл не должен превышать 10 МБ')
    }

    const fileKey = this.storage.generateFileKey('tickets', filename)
    listing.fileKey = fileKey
    await this.listingsRepo.save(listing)

    const uploadUrl = await this.storage.getPresignedUploadUrl(fileKey, contentType)
    return {
      uploadUrl,
      fileKey,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    }
  }

  // ── Reserve (called by BE-3 Escrow) ──────────
  async reserve(id: string): Promise<Listing> {
    const listing = await this.findByIdOrFail(id)
    if (listing.status !== ListingStatus.ACTIVE) {
      throw new ConflictException('Объявление недоступно для покупки')
    }
    listing.status = ListingStatus.RESERVED
    listing.reservedUntil = new Date(Date.now() + 15 * 60 * 1000)
    return this.listingsRepo.save(listing)
  }

  async markSold(id: string): Promise<Listing> {
    const listing = await this.findByIdOrFail(id)
    listing.status = ListingStatus.SOLD
    return this.listingsRepo.save(listing)
  }

  async markCompleted(id: string): Promise<Listing> {
    const listing = await this.findByIdOrFail(id)
    listing.status = ListingStatus.COMPLETED
    return this.listingsRepo.save(listing)
  }

  async adminFindAll(query = '') {
    const qb = this.listingsRepo
      .createQueryBuilder('l')
      .leftJoinAndSelect('l.seller', 'seller')
      .orderBy('l.created_at', 'DESC')
      .take(100)

    const q = query.trim()
    if (q) {
      qb.andWhere(new Brackets((where) => {
        where
          .where('l.id::text ILIKE :q', { q: `%${q}%` })
          .orWhere('l.title ILIKE :q', { q: `%${q}%` })
          .orWhere('l.file_hash ILIKE :q', { q: `%${q}%` })
          .orWhere('seller.phone ILIKE :q', { q: `%${q}%` })
          .orWhere('seller.email ILIKE :q', { q: `%${q}%` })
          .orWhere('seller.name ILIKE :q', { q: `%${q}%` })
      }))
    }

    const listings = await qb.getMany()
    return listings.map((listing) => ({
      id: listing.id,
      title: listing.title,
      seller: {
        id: listing.sellerId,
        name: listing.seller?.name ?? listing.seller?.phone ?? '',
        phone: listing.seller?.phone ?? '',
      },
      price: listing.salePrice,
      nominalPrice: listing.nominalPrice,
      status: listing.status,
      fileHash: listing.fileHash ?? '',
      createdAt: listing.createdAt,
    }))
  }

  // ── Expired reservations job ──────────────────
  async releaseExpiredReservations(): Promise<number> {
    const expired = await this.listingsRepo.find({
      where: {
        status: ListingStatus.RESERVED,
        reservedUntil: LessThan(new Date()),
      },
    })

    if (!expired.length) return 0

    for (const listing of expired) {
      listing.status = ListingStatus.ACTIVE
      listing.reservedUntil = null
    }

    await this.listingsRepo.save(expired)
    return expired.length
  }

  // ── Helpers ───────────────────────────────────
  async findByIdOrFail(id: string): Promise<Listing> {
    const listing = await this.listingsRepo.findOne({ where: { id } })
    if (!listing) throw new NotFoundException('Объявление не найдено')
    return listing
  }

  private assertSellerKyc(seller: User) {
    if (seller.isBlocked) throw new ForbiddenException('Аккаунт заблокирован')
    if (seller.kycStatus === KycStatus.NONE) {
      throw new ForbiddenException('Необходимо пройти KYC продавца для публикации объявлений')
    }
  }

  private assertFileValid(file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Файл обязателен')
    if (!ALLOWED_MIME.includes(file.mimetype)) {
      throw new BadRequestException('Разрешены только PDF, JPG, PNG')
    }
    if (file.size > MAX_FILE_BYTES) {
      throw new BadRequestException('Файл не должен превышать 10 МБ')
    }
  }

  private assertPrice(salePrice: number, nominalPrice: number) {
    if (salePrice > Math.floor(nominalPrice * PRICE_CAP)) {
      throw new BadRequestException(
        `Цена продажи не может превышать ${PRICE_CAP * 100}% от номинала`,
      )
    }
  }

  private async assertListingVelocity(sellerId: string) {
    const key = `listing:user:${sellerId}`
    const count = await this.redis.get(key)
    if (count && Number(count) >= LISTING_VELOCITY_LIMIT) {
      const ttl = await this.redis.ttl(key)
      throw new HttpException(
        { statusCode: 429, message: 'Превышен лимит объявлений. Повторите позже.', retryAfter: ttl },
        429,
      )
    }
  }

  private async assertSellerBasicLimit(seller: User) {
    if (seller.kycStatus !== KycStatus.SELLER_BASIC) return
    const activeCount = await this.listingsRepo.count({
      where: {
        sellerId: seller.id,
        status: In([ListingStatus.ACTIVE, ListingStatus.RESERVED, ListingStatus.SOLD]),
      },
    })
    if (activeCount >= SELLER_BASIC_MAX_LISTINGS) {
      throw new ForbiddenException(
        'Достигнут лимит объявлений. Пройдите верификацию для снятия ограничения',
      )
    }
  }

  private async assertHashUnique(hash: string) {
    const existing = await this.listingsRepo.findOne({ where: { fileHash: hash } })
    if (existing) throw new ConflictException('Такой билет уже выставлен на продажу')
  }

  private async assertNoDuplicate(
    sellerId: string,
    eventDate: string,
    venue: string,
  ) {
    const existing = await this.listingsRepo
      .createQueryBuilder('l')
      .where('l.seller_id = :sellerId', { sellerId })
      .andWhere('l.event_date = :eventDate', { eventDate: new Date(eventDate) })
      .andWhere('l.venue = :venue', { venue })
      .andWhere('l.status NOT IN (:...cancelled)', {
        cancelled: [ListingStatus.CANCELLED],
      })
      .getOne()

    if (existing) {
      throw new ConflictException('У вас уже есть объявление на это мероприятие')
    }
  }

  private sha256(buffer: Buffer): string {
    return createHash('sha256').update(buffer).digest('hex')
  }

  private toPublic(listing: Listing) {
    const { fileKey, ...rest } = listing as any
    return {
      ...rest,
      buyerTotal: Math.ceil(listing.salePrice * 1.09),
    }
  }
}
