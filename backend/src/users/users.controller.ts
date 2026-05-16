import { Controller, Get, Put, Delete, Body, Param, ParseUUIDPipe, UseGuards, HttpCode } from '@nestjs/common'
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger'
import { UsersService } from './users.service'
import { BuyerKycDto } from './dto/buyer-kyc.dto'
import { SellerKycDto } from './dto/seller-kyc.dto'
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'
import { CurrentUser } from '../common/decorators/current-user.decorator'
import { User } from './entities/user.entity'

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Put('kyc/buyer')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Базовый KYC покупателя' })
  updateBuyerKyc(@CurrentUser() user: User, @Body() dto: BuyerKycDto) {
    return this.usersService.updateBuyerKyc(user.id, dto)
  }

  @Put('kyc/seller')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Расширенный KYC продавца' })
  updateSellerKyc(@CurrentUser() user: User, @Body() dto: SellerKycDto) {
    return this.usersService.updateSellerKyc(user.id, dto)
  }

  @Get('me/export')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Выгрузка персональных данных (152-ФЗ, ст. 14)' })
  exportMyData(@CurrentUser() user: User) {
    return this.usersService.exportData(user.id)
  }

  @Delete('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(204)
  @ApiOperation({ summary: 'Анонимизация аккаунта (152-ФЗ, право на забвение)' })
  deleteMe(@CurrentUser() user: User) {
    return this.usersService.anonymize(user.id)
  }

  @Get(':id/public')
  @ApiOperation({ summary: 'Публичный профиль пользователя' })
  getPublicProfile(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.getPublicProfile(id)
  }
}
