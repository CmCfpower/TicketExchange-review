import {
  IsString, IsDateString, IsInt, Min, IsEnum,
  MinLength, MaxLength, IsOptional,
} from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { ListingCategory } from '../entities/listing.entity'

export class CreateListingDto {
  @ApiProperty({ example: 'Щелкунчик — Большой театр' })
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  title: string

  @ApiProperty({ example: '2026-12-25T19:00:00Z' })
  @IsDateString()
  eventDate: string

  @ApiProperty({ example: 'Большой театр' })
  @IsString()
  @MaxLength(255)
  venue: string

  @ApiProperty({ example: 'Москва' })
  @IsString()
  @MaxLength(100)
  city: string

  @ApiProperty({ enum: ListingCategory })
  @IsEnum(ListingCategory)
  category: ListingCategory

  @ApiProperty({ required: false, example: 'Ряд 5, место 12' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  seatInfo?: string

  @ApiProperty({ example: 500000, description: 'В копейках' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  nominalPrice: number

  @ApiProperty({ example: 575000, description: 'В копейках, не более nominalPrice × 1.15' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  salePrice: number
}
