import { Test, TestingModule } from '@nestjs/testing'
import { getRepositoryToken } from '@nestjs/typeorm'
import {
  BadRequestException, ConflictException, ForbiddenException,
} from '@nestjs/common'
import { DisputesService } from './disputes.service'
import { Dispute, DisputeStatus, DisputeResolution, DisputeReason } from './entities/dispute.entity'
import { Review } from './entities/review.entity'
import { Transaction, TransactionStatus } from '../transactions/entities/transaction.entity'
import { User, UserRole, KycStatus } from '../users/entities/user.entity'
import { StorageService } from '../storage/storage.service'
import { YukassaService } from '../payments/yukassa.service'

const mockBuyer = (overrides = {}): User => ({
  id: 'buyer-1', phone: '+79001111111', email: 'b@test.com', name: 'Покупатель',
  role: UserRole.BUYER, kycStatus: KycStatus.BASIC,
  passportEncrypted: null, bankDetails: null, ratingAvg: 0,
  dealsCount: 0, disputeCount: 0, isBlocked: false, emailVerifiedAt: null,
  createdAt: new Date(), updatedAt: new Date(), ...overrides,
})

const mockAdmin = (): User => ({ ...mockBuyer(), id: 'admin-1', role: UserRole.ADMIN })

const mockTx = (overrides = {}) => ({
  id: 'tx-1', buyerId: 'buyer-1', sellerId: 'seller-1',
  status: TransactionStatus.CONFIRMED,
  grossAmount: 272500, nominalAmount: 250000, platformFee: 22500,
  sellerPayout85: 212500, sellerPayout15: 37500,
  yukassaPaymentId: 'pay-1',
  claimsWindowEnd: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  listing: { fileHash: 'abc123', fileKey: 'tickets/test.pdf' },
  ...overrides,
})

const mockFile = (): Express.Multer.File => ({
  fieldname: 'file', originalname: 'proof.jpg', encoding: '7bit',
  mimetype: 'image/jpeg', size: 1024, buffer: Buffer.from('data'),
  destination: '', filename: '', path: '', stream: null as any,
})

const mockDisputeRepo = {
  create: jest.fn(), save: jest.fn(), findOne: jest.fn(), find: jest.fn(),
  createQueryBuilder: jest.fn(),
}
const mockReviewRepo = {
  create: jest.fn(), save: jest.fn(), findOne: jest.fn(), find: jest.fn(),
  createQueryBuilder: jest.fn(),
}
const mockTxRepo = { findOne: jest.fn(), save: jest.fn() }
const mockUsersRepo = { increment: jest.fn() }
const mockStorage = {
  generateFileKey: jest.fn().mockReturnValue('disputes/uuid.jpg'),
  uploadBuffer: jest.fn().mockResolvedValue(undefined),
}
const mockYukassa = {
  refundPayment: jest.fn().mockResolvedValue(undefined),
  capturePayment: jest.fn().mockResolvedValue(undefined),
}

describe('DisputesService', () => {
  let service: DisputesService

  beforeEach(async () => {
    jest.clearAllMocks()
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DisputesService,
        { provide: getRepositoryToken(Dispute), useValue: mockDisputeRepo },
        { provide: getRepositoryToken(Review), useValue: mockReviewRepo },
        { provide: getRepositoryToken(Transaction), useValue: mockTxRepo },
        { provide: getRepositoryToken(User), useValue: mockUsersRepo },
        { provide: StorageService, useValue: mockStorage },
        { provide: YukassaService, useValue: mockYukassa },
      ],
    }).compile()
    service = module.get<DisputesService>(DisputesService)
  })

  describe('create', () => {
    it('создаёт спор при корректных условиях', async () => {
      mockTxRepo.findOne.mockResolvedValue(mockTx())
      mockDisputeRepo.findOne.mockResolvedValue(null)
      const dispute = { id: 'dispute-1', evidenceKeys: ['disputes/uuid.jpg'] }
      mockDisputeRepo.create.mockReturnValue(dispute)
      mockDisputeRepo.save.mockResolvedValue(dispute)
      mockTxRepo.save.mockResolvedValue({})

      const result = await service.create(
        mockBuyer(),
        { transactionId: 'tx-1', reason: DisputeReason.NOT_SCANNED, description: 'Билет не прошёл на входе в театр' },
        mockFile(),
      )
      expect(result.id).toBe('dispute-1')
      expect(mockTxRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: TransactionStatus.DISPUTED }),
      )
    })

    it('отклоняет претензию после claims_window_end', async () => {
      mockTxRepo.findOne.mockResolvedValue(
        mockTx({ claimsWindowEnd: new Date(Date.now() - 1000) }),
      )
      mockDisputeRepo.findOne.mockResolvedValue(null)

      await expect(
        service.create(
          mockBuyer(),
          { transactionId: 'tx-1', reason: DisputeReason.NOT_SCANNED, description: 'Билет не прошёл' },
          mockFile(),
        ),
      ).rejects.toThrow(BadRequestException)
    })

    it('отклоняет повторный спор по той же транзакции', async () => {
      mockTxRepo.findOne.mockResolvedValue(mockTx())
      mockDisputeRepo.findOne.mockResolvedValue({ id: 'existing-dispute' })

      await expect(
        service.create(
          mockBuyer(),
          { transactionId: 'tx-1', reason: DisputeReason.NOT_SCANNED, description: 'Билет не прошёл' },
          mockFile(),
        ),
      ).rejects.toThrow(ConflictException)
    })

    it('запрещает открытие спора не-покупателем', async () => {
      mockTxRepo.findOne.mockResolvedValue(mockTx())
      const otherUser = { ...mockBuyer(), id: 'other-user' }

      await expect(
        service.create(
          otherUser as User,
          { transactionId: 'tx-1', reason: DisputeReason.NOT_SCANNED, description: 'Тест тест тест тест' },
          mockFile(),
        ),
      ).rejects.toThrow(ForbiddenException)
    })

    it('требует обязательное доказательство', async () => {
      mockTxRepo.findOne.mockResolvedValue(mockTx())
      mockDisputeRepo.findOne.mockResolvedValue(null)

      await expect(
        service.create(
          mockBuyer(),
          { transactionId: 'tx-1', reason: DisputeReason.NOT_SCANNED, description: 'Тест тест тест тест' },
          null as any,
        ),
      ).rejects.toThrow(BadRequestException)
    })
  })

  describe('resolve', () => {
    const baseDispute = {
      id: 'dispute-1', transactionId: 'tx-1', status: DisputeStatus.UNDER_REVIEW,
      evidenceKeys: ['k1'], sellerResponseKeys: [],
    }

    it('refund_buyer: вызывает рефанд и помечает транзакцию REFUNDED', async () => {
      mockDisputeRepo.findOne.mockResolvedValue({ ...baseDispute })
      mockTxRepo.findOne.mockResolvedValue(mockTx())
      mockDisputeRepo.save.mockImplementation(d => Promise.resolve(d))
      mockTxRepo.save.mockImplementation(t => Promise.resolve(t))
      mockUsersRepo.increment.mockResolvedValue({})

      const result = await service.resolve('dispute-1', mockAdmin(), {
        resolution: DisputeResolution.REFUND_BUYER,
      })

      expect(mockYukassa.refundPayment).toHaveBeenCalledWith('pay-1', 272500)
      expect(result.resolution).toBe(DisputeResolution.REFUND_BUYER)
      expect(result.status).toBe(DisputeStatus.RESOLVED)
    })

    it('reject: выплачивает 15% продавцу', async () => {
      mockDisputeRepo.findOne.mockResolvedValue({ ...baseDispute })
      mockTxRepo.findOne.mockResolvedValue(mockTx())
      mockDisputeRepo.save.mockImplementation(d => Promise.resolve(d))
      mockTxRepo.save.mockImplementation(t => Promise.resolve(t))
      mockUsersRepo.increment.mockResolvedValue({})

      await service.resolve('dispute-1', mockAdmin(), { resolution: DisputeResolution.REJECT })
      expect(mockYukassa.capturePayment).toHaveBeenCalledWith('pay-1', 37500)
    })
  })

  describe('autoCloseExpiredDisputes', () => {
    it('автоотклоняет спор без доказательств через 48ч', async () => {
      const expired = [{
        id: 'dispute-1', status: DisputeStatus.OPEN,
        transactionId: 'tx-1', evidenceKeys: [],
        resolution: null, resolvedAt: null, adminComment: null,
      }]
      mockDisputeRepo.find.mockResolvedValue(expired)
      mockTxRepo.findOne.mockResolvedValue(mockTx())
      mockYukassa.capturePayment.mockResolvedValue(undefined)
      mockTxRepo.save.mockResolvedValue({})
      mockDisputeRepo.save.mockImplementation(d => Promise.resolve(d))

      const count = await service.autoCloseExpiredDisputes()
      expect(count).toBe(1)
      expect(expired[0].resolution).toBe(DisputeResolution.REJECT)
      expect(expired[0].status).toBe(DisputeStatus.RESOLVED)
    })
  })

  describe('hasOpenDispute', () => {
    it('возвращает true при наличии открытого спора', async () => {
      mockDisputeRepo.findOne.mockResolvedValue({ id: 'dispute-1', status: DisputeStatus.OPEN })
      expect(await service.hasOpenDispute('tx-1')).toBe(true)
    })

    it('возвращает false при отсутствии спора', async () => {
      mockDisputeRepo.findOne.mockResolvedValue(null)
      expect(await service.hasOpenDispute('tx-1')).toBe(false)
    })
  })
})
