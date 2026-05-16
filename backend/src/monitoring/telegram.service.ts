import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import axios from 'axios'
import Redis from 'ioredis'
import { Inject } from '@nestjs/common'
import { REDIS_CLIENT } from '../redis/redis.module'

export type AlertLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM'

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name)
  private readonly botToken: string | undefined
  private readonly chatId: string | undefined

  constructor(
    private readonly cfg: ConfigService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {
    this.botToken = cfg.get<string>('TELEGRAM_BOT_TOKEN')
    this.chatId = cfg.get<string>('TELEGRAM_CHAT_ID')
  }

  async sendAlert(level: AlertLevel, title: string, details?: string): Promise<void> {
    if (!this.botToken || !this.chatId) return

    // Throttle: one alert per (level+title) per 15 min
    const throttleKey = `alert:throttle:${level}:${title.slice(0, 40)}`
    const recent = await this.redis.get(throttleKey)
    if (recent) return
    await this.redis.set(throttleKey, '1', 'EX', 900)

    const emoji = level === 'CRITICAL' ? '🔴' : level === 'HIGH' ? '🟠' : '🟡'
    const time = new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })
    const text = [
      `${emoji} <b>${level}: ${title}</b>`,
      `⏰ ${time} МСК`,
      details ? `\n${details}` : '',
    ].filter(Boolean).join('\n')

    try {
      await axios.post(`https://api.telegram.org/bot${this.botToken}/sendMessage`, {
        chat_id: this.chatId,
        text,
        parse_mode: 'HTML',
      }, { timeout: 5000 })
    } catch (err) {
      this.logger.warn(`Telegram alert failed: ${err}`)
    }
  }
}
