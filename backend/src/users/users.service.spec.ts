import { Test, TestingModule } from '@nestjs/testing'
import { getRepositoryToken } from '@nestjs/typeorm'
import { ConfigService } from '@nestjs/config'
import { ConflictException, ForbiddenException } from '@nestjs/common'
import { UsersService } from './users.service'
import { User, KycStatus, UserRole } from './entities/user.entity'
import { BlacklistEntry, BlacklistType } from './entities/blacklist.entity'

const mockUser = (): User => ({
  id: 'user-1',
  phone: '+79001234567',
  email: null,
  name: null,
  role: UserRole.BUYER,
  kycStatus: KycStatus.NONE,
  passportEncrypted: null,
  bankDetails: null,
  ratingAvg: 0,
  dealsCount: 0,
  disputeCount: 0,
  isBlocked: false,
  emailVerifiedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
})

const mockUsersRepo = {
  findOne: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
}

const mockBlacklistRepo = {
  findOne: jest.fn(),
}

describe('UsersService', () => {
  let service: UsersService

  beforeEach(async () => {
    jest.clearAllMocks()
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: mockUsersRepo },
        { provide: getRepositoryToken(BlacklistEntry), useValue: mockBlacklistRepo },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue('0'.repeat(64)) },
        },
      ],
    }).compile()

    service = module.get<UsersService>(UsersService)
  })

  describe('updateBuyerKyc', () => {
    it('обновляет имя, email и статус KYC', async () => {
      const user = mockUser()
      mockUsersRepo.findOne
        .mockResolvedValueOnce(user)
        .mockResolvedValueOnce(null)
      mockBlacklistRepo.findOne.mockResolvedValue(null)
      mockUsersRepo.save.mockImplementation(u => Promise.resolve(u))

      const result = await service.updateBuyerKyc('user-1', {
        name: 'Иван Петров',
        email: 'ivan@example.com',
      })

      expect(result.kycStatus).toBe(KycStatus.BASIC)
      expect(result.email).toBe('ivan@example.com')
    })

    it('отклоняет email из blacklist', async () => {
      mockUsersRepo.findOne.mockResolvedValue(mockUser())
      mockBlacklistRepo.findOne.mockResolvedValue({ id: 'bl-1', type: BlacklistType.EMAIL })

      await expect(
        service.updateBuyerKyc('user-1', { name: 'Иван', email: 'bad@example.com' }),
      ).rejects.toThrow(ForbiddenException)
    })

    it('отклоняет дублирующийся email', async () => {
      const user = mockUser()
      const otherUser = { ...mockUser(), id: 'user-2', email: 'taken@example.com' }
      mockUsersRepo.findOne
        .mockResolvedValueOnce(user)
        .mockResolvedValueOnce(otherUser)
      mockBlacklistRepo.findOne.mockResolvedValue(null)

      await expect(
        service.updateBuyerKyc('user-1', { name: 'Иван', email: 'taken@example.com' }),
      ).rejects.toThrow(ConflictException)
    })
  })

  describe('updateSellerKyc', () => {
    it('шифрует паспортные данные', async () => {
      const user = mockUser()
      mockUsersRepo.findOne
        .mockResolvedValueOnce(user)
        .mockResolvedValueOnce(null)
      mockBlacklistRepo.findOne.mockResolvedValue(null)
      mockUsersRepo.save.mockImplementation(u => Promise.resolve(u))

      const result = await service.updateSellerKyc('user-1', {
        name: 'Иван Петров',
        email: 'ivan@example.com',
        passportSeries: '4500',
        passportNumber: '123456',
        bankDetails: { type: 'card' as any, cardNumber: '4111111111111111' },
      })

      expect(result.passportEncrypted).toBeTruthy()
      expect(result.passportEncrypted).not.toContain('4500')
      expect(result.kycStatus).toBe(KycStatus.SELLER_BASIC)
    })
  })
})
