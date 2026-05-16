import {
  Controller, Post, Get, Body, Req, HttpCode, UseGuards,
  Param, ForbiddenException, Inject,
} from '@nestjs/common'
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger'
import { Request } from 'express'
import type Redis from 'ioredis'
import { REDIS_CLIENT } from '../redis/redis.module'
import { AuthService } from './auth.service'
import { RequestOtpDto } from './dto/request-otp.dto'
import { VerifyOtpDto } from './dto/verify-otp.dto'
import { RefreshTokenDto } from './dto/refresh-token.dto'
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'
import { CurrentUser } from '../common/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  @Post(['request-otp', 'phone/send-otp'])
  @ApiOperation({ summary: 'Запросить SMS OTP' })
  requestOtp(@Body() dto: RequestOtpDto, @Req() req: Request) {
    // SEC-002: Use X-Real-IP (set by nginx from $remote_addr) — not user-controlled X-Forwarded-For
    const ip = req.headers['x-real-ip'] as string ?? req.ip ?? 'unknown'
    return this.authService.requestOtp(dto, ip)
  }

  @Post(['verify-otp', 'phone/verify'])
  @ApiOperation({ summary: 'Подтвердить OTP и получить JWT' })
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto)
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Обновить access token' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto)
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(204)
  @ApiOperation({ summary: 'Инвалидировать refresh token' })
  logout(@CurrentUser() user: User) {
    return this.authService.logout(user.id)
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Профиль текущего пользователя' })
  me(@CurrentUser() user: User) {
    // SEC-005: Strip server-side fields before returning profile
    const { passportEncrypted, bankDetails, consentIp, ...safeUser } = user as any
    return safeUser
  }

  // ── Dev-only: retrieve OTP from Redis for simulation agents ─────────────
  @Get('dev/otp/:phone')
  @ApiOperation({ summary: '[DEV ONLY] Получить OTP из Redis для симуляции' })
  async devGetOtp(@Param('phone') phone: string) {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException('Not available in production')
    }
    const otp = await this.redis.get(`otp:${phone}`)
    if (!otp) return { otp: null, message: 'OTP не найден или истёк' }
    return { otp, phone }
  }
}
