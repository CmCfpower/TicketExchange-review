import { IsUUID, IsEnum, IsString, MinLength, MaxLength } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'
import { DisputeReason } from '../entities/dispute.entity'

export class CreateDisputeDto {
  @ApiProperty()
  @IsUUID()
  transactionId: string

  @ApiProperty({ enum: DisputeReason })
  @IsEnum(DisputeReason)
  reason: DisputeReason

  @ApiProperty()
  @IsString()
  @MinLength(20)
  @MaxLength(2000)
  description: string
}
