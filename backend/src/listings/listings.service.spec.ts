import { Test, TestingModule } from '@nestjs/testing'
import { getRepositoryToken } from '@nestjs/typeorm'
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common'
import { ListingsService } from './listings.service'
import { Listing, ListingStatus, ListingCategory } from './entities/listing.entity'
import { StorageService } from '../storage/storage.service'
import { User, UserRole, KycStatus } from '../users/entities/user.entity'

const mockSeller = (): User => ({
  id: 'seller-1',
  phone: '+79001234567',
  email: 'seller@test.com',
  name: 'Продавец',
  role: UserRole.SELLER,
  kycStatus: KycStatus.SELLER_BASIC,
  passportEncrypted: 'enc',
  bankDetails: {},
  ratingAvg: 0,
  dealsCount: 0,
  disputeCount: 0,
  isBlocked: false,
  emailVerifiedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
})

const mockFile = (buffer?: Buffer): Express.Multer.File => ({
  fieldname: 'file',
  originalname: 'ticket.pdf',
  encoding: '7bit',
  mimetype: 'application/pdf',
  size: 1024,
  buffer: buffer ?? Buffer.from('fake-pdf-content'),
  destination: '',
  filename: '',
  path: '',
  stream: null as any,
})

const validDto = {
  title: 'Щелкунчик',
  eventDate: '2026-12-25T19:00:00Z',
  venue: 'Большой театр',
  city: 'Москва',
  category: ListingCategory.THEATER,
  nominalPrice: 500000,
  salePrice: 575000,
}

const mockListingsRepo = {
  findOne: jest.fn(),
  find: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  createQueryBuilder: jest.fn(),
}

const mockStorage = {
  generateFileKey: jest.fn().mockReturnValue('tickets/uuid.pdf'),
  getPresignedUploadUrl: jest.fn().mockResolvedValue('https://s3.example.com/upload'),
  fileExists: jest.fn().mockResolvedValue(true),
}

describe('ListingsService', () => {
  let service: ListingsService

  beforeEach(async () => {
    jest.clearAllMocks()
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ListingsService,
        { provide: getRepositoryToken(Listing), useValue: mockListingsRepo },
        { provide: StorageService, useValue: mockStorage },
      ],
    }).compile()

    service = module.get<ListingsService>(ListingsService)
  })

  describe('create', () => {
    it('создаёт объявление при корректных данных', async () => {
      const qb = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(null),
      }
      mockListingsRepo.createQueryBuilder.mockReturnValue(qb)
      mockListingsRepo.findOne.mockResolvedValue(null)
      const listing = { id: 'listing-1', ...validDto }
      mockListingsRepo.create.mockReturnValue(listing)
      mockListingsRepo.save.mockResolvedValue(listing)

      const result = await service.create(mockSeller(), validDto, mockFile())
      expect(result.listing.id).toBe('listing-1')
      expect(result.uploadUrl).toBe('https://s3.example.com/upload')
    })

    it('отклоняет цену выше 115% номинала', async () => {
      const dto = { ...validDto, salePrice: 600000 } // > 500000 * 1.15 = 575000
      await expect(service.create(mockSeller(), dto, mockFile()))
        .rejects.toThrow(BadRequestException)
    })

    it('принимает цену ровно 115% номинала', async () => {
      const qb = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(null),
      }
      mockListingsRepo.createQueryBuilder.mockReturnValue(qb)
      mockListingsRepo.findOne.mockResolvedValue(null)
      const listing = { id: 'listing-1' }
      mockListingsRepo.create.mockReturnValue(listing)
      mockListingsRepo.save.mockResolvedValue(listing)

      const dto = { ...validDto, salePrice: 575000 } // ровно 115%
      await expect(service.create(mockSeller(), dto, mockFile())).resolves.toBeTruthy()
    })

    it('отклоняет дубликат по хэшу файла', async () => {
      const qb = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(null),
      }
      mockListingsRepo.createQueryBuilder.mockReturnValue(qb)
      // Первый findOne — поиск по хэшу → нашли
      mockListingsRepo.findOne.mockResolvedValue({ id: 'existing-1' })

      await expect(service.create(mockSeller(), validDto, mockFile()))
        .rejects.toThrow(ConflictException)
    })

    it('блокирует продавца без KYC', async () => {
      const noKycSeller = { ...mockSeller(), kycStatus: KycStatus.NONE }
      await expect(service.create(noKycSeller as User, validDto, mockFile()))
        .rejects.toThrow(ForbiddenException)
    })

    it('блокирует заблокированного пользователя', async () => {
      const blocked = { ...mockSeller(), isBlocked: true }
      await expect(service.create(blocked as User, validDto, mockFile()))
        .rejects.toThrow(ForbiddenException)
    })

    it('отклоняет файл больше 10 МБ', async () => {
      const bigFile = { ...mockFile(), size: 11 * 1024 * 1024, buffer: Buffer.alloc(11 * 1024 * 1024) }
      await expect(service.create(mockSeller(), validDto, bigFile as Express.Multer.File))
        .rejects.toThrow(BadRequestException)
    })
  })

  describe('releaseExpiredReservations', () => {
    it('переводит истёкшие RESERVED → ACTIVE', async () => {
      const reserved = [
        { id: 'l-1', status: ListingStatus.RESERVED, reservedUntil: new Date(Date.now() - 1000) },
        { id: 'l-2', status: ListingStatus.RESERVED, reservedUntil: new Date(Date.now() - 1000) },
      ]
      mockListingsRepo.find.mockResolvedValue(reserved)
      mockListingsRepo.save.mockResolvedValue(reserved)

      const count = await service.releaseExpiredReservations()
      expect(count).toBe(2)
      expect(reserved[0].status).toBe(ListingStatus.ACTIVE)
    })

    it('возвращает 0 если нет истёкших', async () => {
      mockListingsRepo.find.mockResolvedValue([])
      const count = await service.releaseExpiredReservations()
      expect(count).toBe(0)
    })
  })

  describe('findAll', () => {
    it('возвращает только ACTIVE объявления', async () => {
      const qb = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      }
      mockListingsRepo.createQueryBuilder.mockReturnValue(qb)

      await service.findAll({ page: 1, limit: 20 })
      expect(qb.where).toHaveBeenCalledWith(
        'l.status = :status',
        { status: ListingStatus.ACTIVE },
      )
    })
  })

  describe('remove', () => {
    it('не позволяет удалить RESERVED объявление', async () => {
      mockListingsRepo.findOne.mockResolvedValue({
        id: 'l-1',
        sellerId: 'seller-1',
        status: ListingStatus.RESERVED,
      })
      await expect(service.remove('l-1', mockSeller()))
        .rejects.toThrow(ConflictException)
    })

    it('запрещает удаление чужого объявления', async () => {
      mockListingsRepo.findOne.mockResolvedValue({
        id: 'l-1',
        sellerId: 'other-seller',
        status: ListingStatus.ACTIVE,
      })
      const user = { ...mockSeller(), role: UserRole.BUYER }
      await expect(service.remove('l-1', user as User))
        .rejects.toThrow(ForbiddenException)
    })
  })
})
