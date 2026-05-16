import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { User } from './entities/user.entity'
import { BlacklistEntry } from './entities/blacklist.entity'
import { Transaction } from '../transactions/entities/transaction.entity'
import { Review } from '../disputes/entities/review.entity'
import { UsersService } from './users.service'
import { UsersController } from './users.controller'
import { AdminUsersController } from './admin-users.controller'

@Module({
  imports: [TypeOrmModule.forFeature([User, BlacklistEntry, Transaction, Review])],
  providers: [UsersService],
  controllers: [UsersController, AdminUsersController],
  exports: [UsersService],
})
export class UsersModule {}
