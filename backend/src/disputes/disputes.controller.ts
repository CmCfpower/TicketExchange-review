import {
  Controller, Post, Get, Body, Param, UseGuards,
  UseInterceptors, UploadedFile, ParseUUIDPipe, HttpCode,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes } from '@nestjs/swagger'
import { memoryStorage } from 'multer'
import { DisputesService } from './disputes.service'
import { CreateDisputeDto } from './dto/create-dispute.dto'
import { CreateReviewDto } from './dto/create-review.dto'
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'
import { CurrentUser } from '../common/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'

@ApiTags('disputes')
@Controller()
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class DisputesController {
  constructor(private readonly disputesService: DisputesService) {}

  @Post('disputes')
  @ApiOperation({ summary: 'Открыть претензию' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('evidence_file', { storage: memoryStorage() }))
  create(
    @CurrentUser() user: User,
    @Body() dto: CreateDisputeDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.disputesService.create(user, dto, file)
  }

  @Get('disputes/:id')
  @ApiOperation({ summary: 'Статус спора' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.disputesService.findOne(id, user.id)
  }

  @Post('disputes/:id/evidence')
  @ApiOperation({ summary: 'Загрузить доказательство' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  uploadEvidence(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.disputesService.uploadEvidence(id, user.id, file)
  }

  @Post('disputes/:id/seller-response')
  @ApiOperation({ summary: 'Ответ продавца на претензию' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('evidence_file', { storage: memoryStorage() }))
  sellerResponse(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
    @Body('response_text') responseText: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.disputesService.sellerResponse(id, user.id, responseText, file)
  }

  @Post('reviews')
  @ApiOperation({ summary: 'Оставить отзыв' })
  createReview(@CurrentUser() user: User, @Body() dto: CreateReviewDto) {
    return this.disputesService.createReview(user, dto)
  }

  @Get('reviews/transaction/:transactionId')
  @ApiOperation({ summary: 'Отзывы по сделке' })
  getTransactionReviews(
    @Param('transactionId', ParseUUIDPipe) transactionId: string,
    @CurrentUser() user: User,
  ) {
    return this.disputesService.getTransactionReviews(transactionId, user.id)
  }
}
