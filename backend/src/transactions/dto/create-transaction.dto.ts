import { IsUUID } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export class CreateTransactionDto {
  @ApiProperty({ description: 'ID объявления' })
  @IsUUID()
  listingId: string

  // SEC-003: returnUrl removed from client input — always derived server-side from FRONTEND_URL
}
