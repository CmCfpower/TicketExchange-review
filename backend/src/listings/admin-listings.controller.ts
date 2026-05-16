import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { CurrentUser } from '../common/decorators/current-user.decorator'
import { User, UserRole } from '../users/entities/user.entity'
import { ListingsService } from './listings.service'

@ApiTags('admin')
@Controller('admin/listings')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class AdminListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  @Get()
  findAll(@Query('query') query = '') {
    return this.listingsService.adminFindAll(query)
  }

  @Post(':id/remove')
  remove(@Param('id') id: string, @CurrentUser() admin: User, @Body() _body: { reason?: string }) {
    return this.listingsService.remove(id, admin)
  }

  @Post(':id/deactivate')
  deactivate(@Param('id') id: string, @CurrentUser() admin: User, @Body() _body: { reason?: string }) {
    return this.listingsService.remove(id, admin)
  }
}
