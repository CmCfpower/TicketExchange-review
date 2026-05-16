import { IsEmail, IsString, MinLength, MaxLength } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export class BuyerKycDto {
  @ApiProperty({ example: 'Иван Петров' })
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  name: string

  @ApiProperty({ example: 'ivan@example.com' })
  @IsEmail()
  email: string
}
