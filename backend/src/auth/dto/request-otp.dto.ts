import { IsString, Matches, IsBoolean, Equals } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export class RequestOtpDto {
  @ApiProperty({ example: '+79001234567' })
  @IsString()
  @Matches(/^\+7\d{10}$/, { message: 'phone must be +7XXXXXXXXXX' })
  phone: string

  @ApiProperty({ example: true, description: 'Согласие с политикой конфиденциальности и пользовательским соглашением' })
  @IsBoolean()
  @Equals(true, { message: 'Необходимо принять политику конфиденциальности и пользовательское соглашение' })
  consent: boolean
}
