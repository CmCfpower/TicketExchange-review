import { Injectable, Logger, Inject, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common'
import Redis from 'ioredis'
import { REDIS_CLIENT } from '../redis/redis.module'
import { TelegramService } from './telegram.service'

const CRON_JOBS = [
  { name: 'auto-confirm',      maxStaleSec: 30 * 60,  label: 'auto-confirm (15min)' },
  { name: 'payout-reserve',    maxStaleSec: 120 * 60, label: 'payout-reserve (60min)' },
  { name: 'cancel-expired',    maxStaleSec: 10 * 60,  label: 'cancel-expired (5min)' },
  { name: 'dispute-evidence',  maxStaleSec: 60 * 60,  label: 'dispute-evidence (30min)' },
  { name: 'review-visibility', maxStaleSec: 720 * 60, label: 'review-visibility (6h)' },
]

@Injectable()
export class WatchdogService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(WatchdogService.name)
  private timer: ReturnType<typeof setInterval> | null = null

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly telegram: TelegramService,
  ) {}

  onApplicationBootstrap() {
    // Check every 30 minutes
    this.timer = setInterval(() => this.checkCronJobs(), 30 * 60 * 1000)
  }

  onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer)
  }

  async checkCronJobs() {
    const stale: string[] = []
    for (const job of CRON_JOBS) {
      const ts = await this.redis.get(`cron:last_run:${job.name}`)
      if (!ts) {
        // Job never ran (e.g. just started) — skip
        continue
      }
      const ageSec = (Date.now() - Number(ts)) / 1000
      if (ageSec > job.maxStaleSec) {
        stale.push(`${job.label} — не запускался ${Math.round(ageSec / 60)} мин`)
      }
    }

    if (stale.length > 0) {
      const details = stale.map((s) => `• ${s}`).join('\n')
      this.logger.error(`Stale cron jobs detected:\n${details}`)
      await this.telegram.sendAlert('HIGH', 'Cron jobs не выполняются', details)
    }
  }
}
