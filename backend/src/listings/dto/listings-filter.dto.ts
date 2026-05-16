import { IsOptional, IsString, IsInt, Min, IsDateString, IsEnum } from 'class-validator'
import { Type } from 'class-transformer'
import { ApiProperty } from '@nestjs/swagger'
import { ListingCategory } from '../entities/listing.entity'

export class ListingsFilterDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsEnum(ListingCategory)
  category?: ListingCategory

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  city?: string

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  dateFrom?: string

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  dateTo?: string

  @ApiProperty({ required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceMin?: number

  @ApiProperty({ required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceMax?: number

  @ApiProperty({ required: false, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1

  @ApiProperty({ required: false, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20
}
