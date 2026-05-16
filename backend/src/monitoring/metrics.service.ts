import { Injectable, Inject } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import { DataSource } from 'typeorm'
import { OnEvent } from '@nestjs/event-emitter'
import Redis from 'ioredis'
import { REDIS_CLIENT } from '../redis/redis.module'
import { TelegramService } from './telegram.service'

const CRON_JOBS = [
  { name: 'auto-confirm',      maxStaleSec: 30 * 60 },
  { name: 'payout-reserve',    maxStaleSec: 120 * 60 },
  { name: 'cancel-expired',    maxStaleSec: 10 * 60 },
  { name: 'dispute-evidence',  maxStaleSec: 60 * 60 },
  { name: 'review-visibility', maxStaleSec: 720 * 60 },
]

@Injectable()
export class MetricsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly telegram: TelegramService,
  ) {}

  @OnEvent('monitoring.5xx')
  async handle5xx(payload: { method: string; path: string; status: number }) {
    const epochMin5 = Math.floor(Date.now() / (5 * 60 * 1000))
    const key = `metrics:5xx:${epochMin5}`
    const count = await this.redis.incr(key)
    await this.redis.expire(key, 900)

    if (count === 5 || count % 25 === 0) {
      await this.telegram.sendAlert(
        'CRITICAL',
        `Ошибки 5xx: ${count} за 5 мин`,
        `Последняя: ${payload.method} ${payload.path} → ${payload.status}`,
      )
    }
  }

  async getMetrics() {
    const [listings, transactions, disputes, cronJobs, errors5xx] = await Promise.all([
      this.getListingCounts(),
      this.getTransactionCounts(),
      this.getDisputeCounts(),
      this.getCronStatus(),
      this.get5xxCount(),
    ])

    return { listings, transactions, disputes, cronJobs, errors5xx }
  }

  private async getListingCounts() {
    const rows: Array<{ status: string; count: string }> = await this.dataSource.query(
      `SELECT status, COUNT(*)::int AS count FROM listings GROUP BY status`,
    )
    return Object.fromEntries(rows.map((r) => [r.status, Number(r.count)]))
  }

  private async getTransactionCounts() {
    const [byStatus, todayTotal] = await Promise.all([
      this.dataSource.query(
        `SELECT status, COUNT(*)::int AS count FROM transactions GROUP BY status`,
      ) as Promise<Array<{ status: string; count: string }>>,
      this.dataSource.query(
        `SELECT COUNT(*)::int AS count FROM transactions WHERE created_at >= CURRENT_DATE`,
      ) as Promise<Array<{ count: string }>>,
    ])
    return {
      today: Number(todayTotal[0]?.count ?? 0),
      byStatus: Object.fromEntries(byStatus.map((r) => [r.status, Number(r.count)])),
    }
  }

  private async getDisputeCounts() {
    const rows: Array<{ status: string; count: string }> = await this.dataSource.query(
      `SELECT status, COUNT(*)::int AS count FROM disputes GROUP BY status`,
    )
    const map = Object.fromEntries(rows.map((r) => [r.status, Number(r.count)]))
    const openCount = (map['open'] ?? 0) + (map['awaiting_seller'] ?? 0) + (map['under_review'] ?? 0)
    if (openCount > 10) {
      await this.telegram.sendAlert('MEDIUM', `Открытых споров: ${openCount}`)
    }
    return map
  }

  private async getCronStatus() {
    const results: Record<string, { lastRun: string | null; status: 'ok' | 'stale' | 'unknown' }> = {}
    for (const job of CRON_JOBS) {
      const ts = await this.redis.get(`cron:last_run:${job.name}`)
      if (!ts) {
        results[job.name] = { lastRun: null, status: 'unknown' }
      } else {
        const ago = (Date.now() - Number(ts)) / 1000
        results[job.name] = {
          lastRun: new Date(Number(ts)).toISOString(),
          status: ago > job.maxStaleSec ? 'stale' : 'ok',
        }
      }
    }
    return results
  }

  private async get5xxCount() {
    const epochMin5 = Math.floor(Date.now() / (5 * 60 * 1000))
    const val = await this.redis.get(`metrics:5xx:${epochMin5}`)
    return Number(val ?? 0)
  }
}
