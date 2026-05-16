import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown, Inject } from '@nestjs/common'
import { DisputesService } from './disputes.service'
import Redis from 'ioredis'
import { REDIS_CLIENT } from '../redis/redis.module'

@Injectable()
export class DisputesJobsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(DisputesJobsService.name)
  private timers: ReturnType<typeof setInterval>[] = []

  constructor(
    private readonly disputesService: DisputesService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  onApplicationBootstrap() {
    // Автозакрытие споров без доказательств: каждые 30 мин
    this.timers.push(setInterval(() => this.runAutoClose(), 30 * 60 * 1000))
    // Раскрытие отзывов после 7 дней: каждые 6 часов
    this.timers.push(setInterval(() => this.runRevealReviews(), 6 * 60 * 60 * 1000))
    this.logger.log('Dispute jobs запущены')
  }

  onApplicationShutdown() {
    this.timers.forEach(t => clearInterval(t))
  }

  async runAutoClose() {
    try {
      const n = await this.disputesService.autoCloseExpiredDisputes()
      if (n > 0) this.logger.log(`Автозакрыто споров: ${n}`)
      await this.redis.set('cron:last_run:dispute-evidence', Date.now())
    } catch (e) {
      this.logger.error('runAutoClose failed', e)
    }
  }

  async runRevealReviews() {
    try {
      const n = await this.disputesService.revealExpiredReviews()
      if (n > 0) this.logger.log(`Раскрыто отзывов: ${n}`)
      await this.redis.set('cron:last_run:review-visibility', Date.now())
    } catch (e) {
      this.logger.error('runRevealReviews failed', e)
    }
  }
}
