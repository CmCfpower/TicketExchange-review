import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '../users/entities/user.entity'
import { TransactionStatus } from './entities/transaction.entity'
import { TransactionsService } from './transactions.service'

@ApiTags('admin')
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class AdminTransactionsController {
  constructor(private readonly txService: TransactionsService) {}

  @Get('stats')
  getStats() {
    return this.txService.adminStats()
  }

  @Get('dashboard')
  getDashboard() {
    return this.txService.adminStats()
  }

  @Get('stats/chart')
  getChartData() {
    return this.txService.adminChartData()
  }

  @Get('transactions')
  getTransactions(
    @Query('status') status?: TransactionStatus,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('userId') userId?: string,
  ) {
    return this.txService.adminFindAll({ status, from, to, userId })
  }

  @Post('transactions/:id/manual-payout')
  manualPayout(@Param('id') id: string) {
    return this.txService.forcePayout(id, 'payout_15')
  }

  @Post('transactions/:id/force-payout')
  forcePayout(@Param('id') id: string) {
    return this.txService.forcePayout(id, 'payout_15')
  }
}
