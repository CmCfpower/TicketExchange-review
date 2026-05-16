import { Test, TestingModule } from '@nestjs/testing'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import { UnauthorizedException, ForbiddenException } from '@nestjs/common'
import { AuthService } from './auth.service'
import { SmsService } from './sms.service'
import { UsersService } from '../users/users.service'
import { REDIS_CLIENT } from '../redis/redis.module'
import { BlacklistType } from '../users/entities/blacklist.entity'
import { UserRole } from '../users/entities/user.entity'

const mockRedis = {
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
  incr: jest.fn(),
  expire: jest.fn(),
}

const mockUsersService = {
  isInBlacklist: jest.fn(),
  findOrCreate: jest.fn(),
  findById: jest.fn(),
}

const mockJwtService = {
  sign: jest.fn(),
  verify: jest.fn(),
}

const mockSmsService = { send: jest.fn() }

const mockConfig = { get: jest.fn((key: string, fallback?: any) => fallback) }

describe('AuthService', () => {
  let service: AuthService

  beforeEach(async () => {
    jest.clearAllMocks()
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: REDIS_CLIENT, useValue: mockRedis },
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfig },
        { provide: SmsService, useValue: mockSmsService },
      ],
    }).compile()

    service = module.get<AuthService>(AuthService)
  })

  describe('requestOtp', () => {
    it('отправляет OTP для незаблокированного номера', async () => {
      mockUsersService.isInBlacklist.mockResolvedValue(false)
      mockRedis.incr.mockResolvedValue(1)
      mockRedis.expire.mockResolvedValue(1)
      mockRedis.set.mockResolvedValue('OK')
      mockSmsService.send.mockResolvedValue(undefined)

      const result = await service.requestOtp({ phone: '+79001234567' }, '127.0.0.1')
      expect(result.message).toBe('OTP отправлен')
      expect(mockSmsService.send).toHaveBeenCalledWith('+79001234567', expect.stringContaining('код'))
    })

    it('блокирует заблокированный номер', async () => {
      mockUsersService.isInBlacklist.mockResolvedValue(true)
      await expect(
        service.requestOtp({ phone: '+79001234567' }, '127.0.0.1'),
      ).rejects.toThrow(ForbiddenException)
    })

    it('применяет rate limit после 5 попыток', async () => {
      mockUsersService.isInBlacklist.mockResolvedValue(false)
      mockRedis.incr.mockResolvedValue(6)
      await expect(
        service.requestOtp({ phone: '+79001234567' }, '127.0.0.1'),
      ).rejects.toThrow(ForbiddenException)
    })
  })

  describe('verifyOtp', () => {
    it('возвращает токены при верном OTP', async () => {
      mockRedis.get.mockResolvedValue('123456')
      mockRedis.del.mockResolvedValue(1)
      mockUsersService.findOrCreate.mockResolvedValue({
        id: 'user-1', role: UserRole.BUYER, isBlocked: false,
      })
      mockRedis.set.mockResolvedValue('OK')
      mockJwtService.sign.mockReturnValue('token')
      mockConfig.get.mockReturnValue(900)

      const result = await service.verifyOtp({ phone: '+79001234567', code: '123456' })
      expect(result).toHaveProperty('accessToken')
      expect(result).toHaveProperty('refreshToken')
    })

    it('отклоняет неверный OTP', async () => {
      mockRedis.get.mockResolvedValue('654321')
      await expect(
        service.verifyOtp({ phone: '+79001234567', code: '000000' }),
      ).rejects.toThrow(UnauthorizedException)
    })

    it('отклоняет истёкший OTP (null в Redis)', async () => {
      mockRedis.get.mockResolvedValue(null)
      await expect(
        service.verifyOtp({ phone: '+79001234567', code: '123456' }),
      ).rejects.toThrow(UnauthorizedException)
    })

    it('блокирует заблокированного пользователя', async () => {
      mockRedis.get.mockResolvedValue('123456')
      mockRedis.del.mockResolvedValue(1)
      mockUsersService.findOrCreate.mockResolvedValue({
        id: 'user-1', role: UserRole.BUYER, isBlocked: true,
      })
      await expect(
        service.verifyOtp({ phone: '+79001234567', code: '123456' }),
      ).rejects.toThrow(ForbiddenException)
    })
  })

  describe('logout', () => {
    it('удаляет refresh token из Redis', async () => {
      mockRedis.del.mockResolvedValue(1)
      await service.logout('user-1')
      expect(mockRedis.del).toHaveBeenCalledWith('refresh:user-1')
    })
  })
})
