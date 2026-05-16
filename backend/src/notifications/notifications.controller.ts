import {
  Controller, Get, Post, Body, Query,
  UseGuards, ParseIntPipe, DefaultValuePipe,
} from '@nestjs/common'
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger'
import { NotificationsService } from './notifications.service'
import { MarkReadDto } from './dto/mark-read.dto'
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'
import { CurrentUser } from '../common/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'

@ApiTags('notifications')
@Controller('notifications')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class NotificationsController {
  constructor(private readonly notifService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'Список in-app уведомлений текущего пользователя' })
  findAll(
    @CurrentUser() user: User,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.notifService.getUserNotifications(user.id, page, limit)
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Количество непрочитанных уведомлений' })
  unreadCount(@CurrentUser() user: User) {
    return this.notifService.getUnreadCount(user.id).then(count => ({ count }))
  }

  @Post('mark-read')
  @ApiOperation({ summary: 'Отметить уведомления прочитанными' })
  markRead(@CurrentUser() user: User, @Body() dto: MarkReadDto) {
    return this.notifService.markRead(user.id, dto.ids)
  }
}
