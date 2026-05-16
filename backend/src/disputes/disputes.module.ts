import { Module, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { MulterModule } from '@nestjs/platform-express'
import { memoryStorage } from 'multer'
import { Dispute } from './entities/dispute.entity'
import { Review } from './entities/review.entity'
import { DisputesService } from './disputes.service'
import { DisputesController } from './disputes.controller'
import { AdminDisputesController } from './admin-disputes.controller'
import { DisputesJobsService } from './disputes-jobs.service'
import { Transaction } from '../transactions/entities/transaction.entity'
import { DeliveryReceipt } from '../transactions/entities/delivery-receipt.entity'
import { User } from '../users/entities/user.entity'
import { StorageModule } from '../storage/storage.module'
import { PaymentsModule } from '../payments/payments.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([Dispute, Review, Transaction, DeliveryReceipt, User]),
    MulterModule.register({ storage: memoryStorage() }),
    StorageModule,
    PaymentsModule,
  ],
  controllers: [DisputesController, AdminDisputesController],
  providers: [DisputesService, DisputesJobsService],
  exports: [DisputesService],
})
export class DisputesModule {}
