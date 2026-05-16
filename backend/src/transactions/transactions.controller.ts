import {
  Controller, Post, Get, Body, Param,
  UseGuards, ParseUUIDPipe, HttpCode, Req,
} from '@nestjs/common'
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger'
import { Request } from 'express'
import { TransactionsService } from './transactions.service'
import { CreateTransactionDto } from './dto/create-transaction.dto'
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'
import { CurrentUser } from '../common/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'

@ApiTags('transactions')
@Controller('transactions')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class TransactionsController {
  constructor(private readonly txService: TransactionsService) {}

  @Post()
  @ApiOperation({ summary: 'Начать покупку — создать транзакцию и платёж ЮKassa' })
  create(@CurrentUser() user: User, @Body() dto: CreateTransactionDto) {
    return this.txService.create(user, dto)
  }

  @Get('my/purchases')
  findMyPurchases(@CurrentUser() user: User) {
    return this.txService.findMyPurchases(user.id)
  }

  @Get('my/payouts')
  findMyPayouts(@CurrentUser() user: User) {
    return this.txService.findMyPayouts(user.id)
  }

  @Get(':id')
  @ApiOperation({ summary: 'Статус транзакции' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.txService.findOne(id, user.id)
  }

  @Post(':id/confirm-delivery')
  @ApiOperation({ summary: 'Покупатель подтверждает получение билета' })
  confirmDelivery(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.txService.confirmDelivery(id, user.id)
  }

  @Post(':id/deliver-ticket')
  @ApiOperation({ summary: 'Продавец передаёт билет покупателю' })
  deliverTicket(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.txService.deliverTicket(id, user.id)
  }

  @Get(':id/ticket')
  @ApiOperation({ summary: 'Получить presigned URL файла билета (только покупатель)' })
  getTicketUrl(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
    @Req() req: Request,
  ) {
    // SEC-002: Use X-Real-IP (set by nginx from $remote_addr) — not user-controlled X-Forwarded-For
    const ip = req.headers['x-real-ip'] as string ?? req.ip ?? 'unknown'
    return this.txService.getTicketUrl(id, user.id, ip)
  }
}
