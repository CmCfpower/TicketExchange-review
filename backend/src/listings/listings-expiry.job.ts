import { Injectable, Logger } from '@nestjs/common'
import { ListingsService } from './listings.service'

@Injectable()
export class ListingsExpiryJob {
  private readonly logger = new Logger(ListingsExpiryJob.name)
  private timer: ReturnType<typeof setInterval> | null = null

  constructor(private readonly listingsService: ListingsService) {}

  start(intervalMs = 5 * 60 * 1000) {
    this.timer = setInterval(() => this.run(), intervalMs)
    this.logger.log(`Запущен job снятия истёкших резерваций (интервал ${intervalMs / 1000}с)`)
  }

  stop() {
    if (this.timer) clearInterval(this.timer)
  }

  async run(): Promise<number> {
    try {
      const count = await this.listingsService.releaseExpiredReservations()
      if (count > 0) {
        this.logger.log(`Снято ${count} истёкших резерваций`)
      }
      return count
    } catch (err) {
      this.logger.error('Ошибка job истёкших резерваций', err)
      return 0
    }
  }
}
