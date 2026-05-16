import { Module, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { MulterModule } from '@nestjs/platform-express'
import { memoryStorage } from 'multer'
import { Listing } from './entities/listing.entity'
import { ListingsService } from './listings.service'
import { ListingsController } from './listings.controller'
import { AdminListingsController } from './admin-listings.controller'
import { ListingsExpiryJob } from './listings-expiry.job'
import { StorageModule } from '../storage/storage.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([Listing]),
    MulterModule.register({ storage: memoryStorage() }),
    StorageModule,
  ],
  controllers: [ListingsController, AdminListingsController],
  providers: [ListingsService, ListingsExpiryJob],
  exports: [ListingsService],
})
export class ListingsModule implements OnApplicationBootstrap, OnApplicationShutdown {
  constructor(private readonly expiryJob: ListingsExpiryJob) {}

  onApplicationBootstrap() {
    this.expiryJob.start()
  }

  onApplicationShutdown() {
    this.expiryJob.stop()
  }
}
