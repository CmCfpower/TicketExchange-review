import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { CurrentUser } from '../common/decorators/current-user.decorator'
import { User, UserRole } from './entities/user.entity'
import { BlacklistType } from './entities/blacklist.entity'
import { UsersService } from './users.service'

@ApiTags('admin')
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('users')
  searchUsers(@Query('query') query = '') {
    return this.usersService.adminSearchUsers(query)
  }

  @Get('users/:id')
  getUser(@Param('id') id: string) {
    return this.usersService.adminGetUser(id)
  }

  @Post('users/:id/block')
  blockUser(@Param('id') id: string) {
    return this.usersService.adminSetBlocked(id, true)
  }

  @Post('users/:id/unblock')
  unblockUser(@Param('id') id: string) {
    return this.usersService.adminSetBlocked(id, false)
  }

  @Get('blacklist')
  getBlacklist() {
    return this.usersService.adminGetBlacklist()
  }

  @Post('blacklist')
  addBlacklist(
    @CurrentUser() admin: User,
    @Body() body: { type: BlacklistType; value: string; reason: string },
  ) {
    return this.usersService.adminAddBlacklist(admin.id, body)
  }

  @Delete('blacklist/:id')
  removeBlacklist(@Param('id') id: string) {
    return this.usersService.adminRemoveBlacklist(id)
  }
}
