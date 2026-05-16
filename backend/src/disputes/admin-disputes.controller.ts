import {
  Controller, Post, Get, Body, Param,
  UseGuards, ParseUUIDPipe, Query,
} from '@nestjs/common'
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger'
import { DisputesService } from './disputes.service'
import { ResolveDisputeDto } from './dto/resolve-dispute.dto'
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { CurrentUser } from '../common/decorators/current-user.decorator'
import { User, UserRole } from '../users/entities/user.entity'
import { DisputeStatus } from './entities/dispute.entity'

@ApiTags('admin')
@Controller('admin/disputes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class AdminDisputesController {
  constructor(private readonly disputesService: DisputesService) {}

  @Get()
  @ApiOperation({ summary: 'Список споров (admin)' })
  findAll(
    @Query('status') status?: DisputeStatus,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.disputesService.findAll({ status, page: +page, limit: +limit })
  }

  @Get(':id')
  @ApiOperation({ summary: 'Ð¡Ð¿Ð¾Ñ€ Ð´Ð»Ñ admin' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.disputesService.adminFindOne(id)
  }

  @Post(':id/resolve')
  @ApiOperation({ summary: 'Вынести решение по спору' })
  resolve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() admin: User,
    @Body() dto: ResolveDisputeDto,
  ) {
    return this.disputesService.resolve(id, admin, dto)
  }
}
