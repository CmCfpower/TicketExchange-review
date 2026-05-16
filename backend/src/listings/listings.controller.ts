import {
  Controller, Get, Post, Delete, Body, Param, Query,
  UseGuards, UseInterceptors, UploadedFile, ParseUUIDPipe,
  HttpCode,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes } from '@nestjs/swagger'
import { memoryStorage } from 'multer'
import { ListingsService } from './listings.service'
import { CreateListingDto } from './dto/create-listing.dto'
import { ListingsFilterDto } from './dto/listings-filter.dto'
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'
import { CurrentUser } from '../common/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'

@ApiTags('listings')
@Controller('listings')
export class ListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  @Get()
  @ApiOperation({ summary: 'Каталог объявлений' })
  findAll(@Query() filter: ListingsFilterDto) {
    return this.listingsService.findAll(filter)
  }

  @Get('my')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  findMine(@CurrentUser() user: User) {
    return this.listingsService.findMine(user.id)
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Создать объявление' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  async create(
    @CurrentUser() user: User,
    @Body() dto: CreateListingDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const { listing, uploadUrl } = await this.listingsService.create(user, dto, file)
    return { id: listing.id, presignedUploadUrl: uploadUrl }
  }

  @Get(':id')
  @ApiOperation({ summary: 'Карточка объявления' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.listingsService.findOne(id)
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(204)
  @ApiOperation({ summary: 'Снять объявление' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.listingsService.remove(id, user)
  }

  @Post(':id/confirm-upload')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Подтвердить загрузку файла (DRAFT → ACTIVE)' })
  confirmUpload(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.listingsService.confirmUpload(id, user.id)
  }

  @Post(':id/presigned-upload')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Получить presigned URL для загрузки файла' })
  getPresignedUploadUrl(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
    @Body() body: { filename: string; contentType: string; size: number },
  ) {
    return this.listingsService.getPresignedUploadUrl(
      id, user.id, body.filename, body.contentType, body.size,
    )
  }
}
