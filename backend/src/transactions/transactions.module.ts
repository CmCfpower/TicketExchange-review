import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Transaction } from './entities/transaction.entity'
import { DeliveryReceipt } from './entities/delivery-receipt.entity'
import { TransactionsService } from './transactions.service'
import { TransactionsController } from './transactions.controller'
import { AdminTransactionsController } from './admin-transactions.controller'
import { TransactionsJobsService } from './transactions-jobs.service'
import { ListingsModule } from '../listings/listings.module'
import { UsersModule } from '../users/users.module'
import { StorageModule } from '../storage/storage.module'
import { PaymentsModule } from '../payments/payments.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([Transaction, DeliveryReceipt]),
    ListingsModule,
    UsersModule,
    StorageModule,
    PaymentsModule,
  ],
  controllers: [TransactionsController, AdminTransactionsController],
  providers: [TransactionsService, TransactionsJobsService],
  exports: [TransactionsService],
})
export class TransactionsModule {}
