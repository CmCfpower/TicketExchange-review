import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown, Inject } from '@nestjs/common'
import { TransactionsService } from './transactions.service'
import Redis from 'ioredis'
import { REDIS_CLIENT } from '../redis/redis.module'

@Injectable()
export class TransactionsJobsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(TransactionsJobsService.name)
  private timers: ReturnType<typeof setInterval>[] = []

  constructor(
    private readonly txService: TransactionsService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  onApplicationBootstrap() {
    // Auto-confirm delivered: каждые 15 мин
    this.timers.push(setInterval(() => this.runAutoConfirm(), 15 * 60 * 1000))
    // Payout reserve 15%: каждый час
    this.timers.push(setInterval(() => this.runPayoutReserve(), 60 * 60 * 1000))
    // Cancel expired pending: каждые 5 мин
    this.timers.push(setInterval(() => this.runCancelExpired(), 5 * 60 * 1000))
    this.logger.log('Транзакционные jobs запущены')
  }

  onApplicationShutdown() {
    this.timers.forEach(t => clearInterval(t))
  }

  async runAutoConfirm() {
    try {
      const n = await this.txService.autoConfirmDelivered()
      if (n > 0) this.logger.log(`Auto-confirmed: ${n} транзакций`)
      await this.redis.set('cron:last_run:auto-confirm', Date.now())
    } catch (e) { this.logger.error('runAutoConfirm failed', e) }
  }

  async runPayoutReserve() {
    try {
      const n = await this.txService.payoutReserve()
      if (n > 0) this.logger.log(`Payout 15%: ${n} транзакций`)
      await this.redis.set('cron:last_run:payout-reserve', Date.now())
    } catch (e) { this.logger.error('runPayoutReserve failed', e) }
  }

  async runCancelExpired() {
    try {
      const n = await this.txService.cancelExpiredPending()
      if (n > 0) this.logger.log(`Cancelled expired: ${n} транзакций`)
      await this.redis.set('cron:last_run:cancel-expired', Date.now())
    } catch (e) { this.logger.error('runCancelExpired failed', e) }
  }
}
