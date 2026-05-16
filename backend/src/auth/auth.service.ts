import {
  Injectable, UnauthorizedException, ForbiddenException,
  BadRequestException, Inject,
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import { randomInt } from 'crypto'
import type Redis from 'ioredis'
import { REDIS_CLIENT } from '../redis/redis.module'
import { UsersService } from '../users/users.service'
import { BlacklistType } from '../users/entities/blacklist.entity'
import { RequestOtpDto } from './dto/request-otp.dto'
import { VerifyOtpDto } from './dto/verify-otp.dto'
import { RefreshTokenDto } from './dto/refresh-token.dto'
import { SmsService } from './sms.service'

const OTP_TTL = 300          // 5 min
const OTP_RATE_TTL = 600     // 10 min
const OTP_RATE_LIMIT = 5

@Injectable()
export class AuthService {
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly cfg: ConfigService,
    private readonly smsService: SmsService,
  ) {}

  // ── OTP ──────────────────────────────────────
  async requestOtp(dto: RequestOtpDto, ip: string) {
    const { phone } = dto

    if (await this.usersService.isInBlacklist(BlacklistType.PHONE, phone)) {
      throw new ForbiddenException('Номер телефона заблокирован')
    }

    const rateKey = `otp:rate:${ip}`
    const attempts = await this.redis.incr(rateKey)
    if (attempts === 1) await this.redis.expire(rateKey, OTP_RATE_TTL)
    if (attempts > OTP_RATE_LIMIT) {
      throw new ForbiddenException('Слишком много попыток. Повторите через 10 минут')
    }

    const code = String(randomInt(100000, 999999))
    await this.redis.set(`otp:${phone}`, code, 'EX', OTP_TTL)
    // Сохраняем IP для логирования согласия при верификации OTP
    await this.redis.set(`otp:consent:${phone}`, ip, 'EX', OTP_TTL)

    await this.smsService.send(phone, `Ваш код входа: ${code}. Действует 5 минут.`)

    return {
      message: 'OTP отправлен',
      expiresAt: new Date(Date.now() + OTP_TTL * 1000).toISOString(),
    }
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const { phone, code } = dto
    const stored = await this.redis.get(`otp:${phone}`)

    if (!stored || stored !== code) {
      throw new UnauthorizedException('Неверный или истёкший код')
    }

    await this.redis.del(`otp:${phone}`)

    const user = await this.usersService.findOrCreate(phone)

    if (user.isBlocked) {
      throw new ForbiddenException('Аккаунт заблокирован')
    }

    // Логируем согласие с ПД при первом входе (152-ФЗ)
    if (!user.consentAt) {
      const consentIp = await this.redis.get(`otp:consent:${phone}`)
      await this.usersService.recordConsent(user.id, consentIp ?? 'unknown')
    }
    await this.redis.del(`otp:consent:${phone}`)

    return this.issueTokens(user.id, user.role)
  }

  // ── Tokens ────────────────────────────────────
  private async issueTokens(userId: string, role: string) {
    const accessTtl = Number(this.cfg.get('JWT_ACCESS_TTL') ?? 900)
    const refreshTtl = Number(this.cfg.get('JWT_REFRESH_TTL') ?? 2592000)
    const secret = this.cfg.get<string>('JWT_SECRET', 'secret')

    const accessToken = this.jwtService.sign(
      { sub: userId, role },
      { secret, expiresIn: accessTtl },
    )

    const refreshToken = this.jwtService.sign(
      { sub: userId, type: 'refresh' },
      { secret, expiresIn: refreshTtl },
    )

    await this.redis.set(`refresh:${userId}`, refreshToken, 'EX', refreshTtl)

    return { accessToken, refreshToken, expiresIn: accessTtl }
  }

  async refresh(dto: RefreshTokenDto) {
    const secret = this.cfg.get<string>('JWT_SECRET', 'secret')
    let payload: any

    try {
      payload = this.jwtService.verify(dto.refreshToken, { secret })
    } catch {
      throw new UnauthorizedException('Недействительный refresh token')
    }

    if (payload.type !== 'refresh') {
      throw new UnauthorizedException('Недействительный тип токена')
    }

    const stored = await this.redis.get(`refresh:${payload.sub}`)
    if (stored !== dto.refreshToken) {
      throw new UnauthorizedException('Refresh token отозван')
    }

    const user = await this.usersService.findById(payload.sub)
    return this.issueTokens(user.id, user.role)
  }

  async logout(userId: string) {
    await this.redis.del(`refresh:${userId}`)
  }
}
