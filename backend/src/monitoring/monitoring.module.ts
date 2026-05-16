import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { MetricsService } from './metrics.service'
import { TelegramService } from './telegram.service'
import { WatchdogService } from './watchdog.service'
import { MonitoringController } from './monitoring.controller'

@Module({
  imports: [TypeOrmModule.forFeature([])],
  providers: [MetricsService, TelegramService, WatchdogService],
  controllers: [MonitoringController],
  exports: [TelegramService],
})
export class MonitoringModule {}
