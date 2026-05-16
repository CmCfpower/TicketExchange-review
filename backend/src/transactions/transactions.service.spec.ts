import { Test, TestingModule } from '@nestjs/testing'
import { getRepositoryToken } from '@nestjs/typeorm'
import {
  BadRequestException, ConflictException,
  ForbiddenException, NotFoundException,
} from '@nestjs/common'
import { TransactionsService } from './transactions.service'
import { Transaction, TransactionStatus } from './entities/transaction.entity'
import { DeliveryReceipt } from './entities/delivery-receipt.entity'
import { ListingsService } from '../listings/listings.service'
import { UsersService } from '../users/users.service'
import { StorageService } from '../storage/storage.service'
import { YukassaService } from '../payments/yukassa.service'
import { ListingStatus } from '../listings/entities/listing.entity'
import { User, UserRole, KycStatus } from '../users/entities/user.entity'

const mockBuyer = (): User => ({
  id: 'buyer-1', phone: '+79001111111', email: 'b@test.com', name: 'Покупатель',
  role: UserRole.BUYER, kycStatus: KycStatus.BASIC,
  passportEncrypted: null, bankDetails: null, ratingAvg: 0, dealsCount: 0,
  disputeCount: 0, isBlocked: false, emailVerifiedAt: null,
  createdAt: new Date(), updatedAt: new Date(),
})

const mockListing = () => ({
  id: 'listing-1', sellerId: 'seller-1', title: 'Test', status: ListingStatus.ACTIVE,
  salePrice: 250000, nominalPrice: 250000, eventDate: new Date('2026-12-25T19:00:00Z'),
  fileKey: 'tickets/test.pdf', fileHash: 'abc123',
})

const mockTxRepo = {
  create: jest.fn(), save: jest.fn(), findOne: jest.fn(), find: jest.fn(),
  createQueryBuilder: jest.fn(),
}
const mockReceiptRepo = { create: jest.fn(), save: jest.fn() }
const mockListingsService = {
  findByIdOrFail: jest.fn(), reserve: jest.fn(),
  markSold: jest.fn(), markCompleted: jest.fn(),
}
const mockUsersService = { findById: jest.fn() }
const mockStorageService = { getPresignedDownloadUrl: jest.fn() }
const mockYukassa = {
  createPayment: jest.fn(), capturePayment: jest.fn(),
  cancelPayment: jest.fn(), refundPayment: jest.fn(),
}

describe('TransactionsService', () => {
  let service: TransactionsService

  beforeEach(async () => {
    jest.clearAllMocks()
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransactionsService,
        { provide: getRepositoryToken(Transaction), useValue: mockTxRepo },
        { provide: getRepositoryToken(DeliveryReceipt), useValue: mockReceiptRepo },
        { provide: ListingsService, useValue: mockListingsService },
        { provide: UsersService, useValue: mockUsersService },
        { provide: StorageService, useValue: mockStorageService },
        { provide: YukassaService, useValue: mockYukassa },
      ],
    }).compile()
    service = module.get<TransactionsService>(TransactionsService)
  })

  describe('create', () => {
    it('создаёт транзакцию и возвращает payment URL', async () => {
      const listing = mockListing()
      mockListingsService.findByIdOrFail.mockResolvedValue(listing)
      mockUsersService.findById.mockResolvedValue({ id: 'seller-1', bankDetails: {} })
      const tx = { id: 'tx-1', ...listing }
      mockTxRepo.create.mockReturnValue(tx)
      mockTxRepo.save.mockResolvedValue(tx)
      mockYukassa.createPayment.mockResolvedValue({
        id: 'pay-1', status: 'pending', confirmationUrl: 'https://pay.yookassa.ru/pay',
      })
      mockListingsService.reserve.mockResolvedValue(undefined)

      const result = await service.create(mockBuyer(), { listingId: 'listing-1' })
      expect(result.paymentUrl).toBe('https://pay.yookassa.ru/pay')
      expect(result.transactionId).toBe('tx-1')
    })

    it('блокирует покупку своего объявления', async () => {
      const listing = { ...mockListing(), sellerId: 'buyer-1' }
      mockListingsService.findByIdOrFail.mockResolvedValue(listing)
      await expect(service.create(mockBuyer(), { listingId: 'listing-1' }))
        .rejects.toThrow(BadRequestException)
    })

    it('блокирует покупку зарезервированного объявления', async () => {
      const listing = { ...mockListing(), status: ListingStatus.RESERVED }
      mockListingsService.findByIdOrFail.mockResolvedValue(listing)
      await expect(service.create(mockBuyer(), { listingId: 'listing-1' }))
        .rejects.toThrow(ConflictException)
    })

    it('правильно рассчитывает комиссию 9%', async () => {
      const listing = { ...mockListing(), salePrice: 250000 }
      mockListingsService.findByIdOrFail.mockResolvedValue(listing)
      mockUsersService.findById.mockResolvedValue({ id: 'seller-1', bankDetails: {} })
      mockTxRepo.create.mockImplementation(data => ({ id: 'tx-1', ...data }))
      mockTxRepo.save.mockImplementation(d => Promise.resolve(d))
      mockYukassa.createPayment.mockResolvedValue({
        id: 'pay-1', status: 'pending', confirmationUrl: 'https://pay.yookassa.ru',
      })
      mockListingsService.reserve.mockResolvedValue(undefined)

      await service.create(mockBuyer(), { listingId: 'listing-1' })
      const createCall = mockTxRepo.create.mock.calls[0][0]
      // gross = 250000 + ceil(250000 * 0.09) = 250000 + 22500 = 272500
      expect(createCall.grossAmount).toBe(272500)
      expect(createCall.platformFee).toBe(22500)
    })
  })

  describe('handlePaymentSucceeded (webhook idempotency)', () => {
    it('обновляет статус на ESCROW при первом вызове', async () => {
      const tx = { id: 'tx-1', status: TransactionStatus.PENDING, listingId: 'listing-1' }
      mockTxRepo.findOne.mockResolvedValue(tx)
      mockTxRepo.save.mockResolvedValue(tx)
      mockListingsService.markSold.mockResolvedValue(undefined)

      await service.handlePaymentSucceeded('pay-1')
      expect(tx.status).toBe(TransactionStatus.ESCROW)
      expect(mockListingsService.markSold).toHaveBeenCalledWith('listing-1')
    })

    it('игнорирует повторный вызов (идемпотентность)', async () => {
      const tx = { id: 'tx-1', status: TransactionStatus.ESCROW }
      mockTxRepo.findOne.mockResolvedValue(tx)

      await service.handlePaymentSucceeded('pay-1')
      expect(mockTxRepo.save).not.toHaveBeenCalled()
    })
  })

  describe('getTicketUrl', () => {
    it('возвращает presigned URL для покупателя в статусе DELIVERED', async () => {
      const tx = {
        id: 'tx-1', buyerId: 'buyer-1', listingId: 'listing-1',
        status: TransactionStatus.DELIVERED,
        listing: { fileKey: 'tickets/test.pdf', fileHash: 'abc123' },
      }
      mockTxRepo.findOne.mockResolvedValue(tx)
      mockStorageService.getPresignedDownloadUrl.mockResolvedValue('https://s3.example.com/dl')
      mockReceiptRepo.create.mockReturnValue({})
      mockReceiptRepo.save.mockResolvedValue({})

      const result = await service.getTicketUrl('tx-1', 'buyer-1', '127.0.0.1')
      expect(result.downloadUrl).toBe('https://s3.example.com/dl')
      expect(result.fileHash).toBe('abc123')
    })

    it('запрещает доступ не-покупателю', async () => {
      const tx = {
        id: 'tx-1', buyerId: 'buyer-1', status: TransactionStatus.DELIVERED,
        listing: { fileKey: 'k', fileHash: 'h' },
      }
      mockTxRepo.findOne.mockResolvedValue(tx)
      await expect(service.getTicketUrl('tx-1', 'other-user', '127.0.0.1'))
        .rejects.toThrow(ForbiddenException)
    })

    it('запрещает доступ при статусе PENDING', async () => {
      const tx = {
        id: 'tx-1', buyerId: 'buyer-1', status: TransactionStatus.PENDING,
        listing: { fileKey: 'k', fileHash: 'h' },
      }
      mockTxRepo.findOne.mockResolvedValue(tx)
      await expect(service.getTicketUrl('tx-1', 'buyer-1', '127.0.0.1'))
        .rejects.toThrow(ForbiddenException)
    })
  })

  describe('autoConfirmDelivered', () => {
    it('подтверждает транзакции старше 24ч', async () => {
      const oldDelivery = new Date(Date.now() - 25 * 60 * 60 * 1000)
      const txs = [
        { id: 'tx-1', status: TransactionStatus.DELIVERED, deliveryAt: oldDelivery, yukassaPaymentId: 'pay-1', sellerPayout85: 212500 },
      ]
      mockTxRepo.find.mockResolvedValue(txs)
      mockYukassa.capturePayment.mockResolvedValue(undefined)
      mockTxRepo.save.mockImplementation(d => Promise.resolve(d))

      const count = await service.autoConfirmDelivered()
      expect(count).toBe(1)
      expect(mockYukassa.capturePayment).toHaveBeenCalledWith('pay-1', 212500)
    })
  })
})
