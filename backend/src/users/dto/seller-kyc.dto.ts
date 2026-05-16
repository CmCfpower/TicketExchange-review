import {
  IsEmail, IsString, MinLength, MaxLength,
  Matches, IsEnum, ValidateIf,
} from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export enum BankDetailsType {
  CARD = 'card',
  SBP = 'sbp',
}

export class BankDetailsDto {
  @ApiProperty({ enum: BankDetailsType })
  @IsEnum(BankDetailsType)
  type: BankDetailsType

  @ApiProperty({ required: false, example: '4111111111111111' })
  @ValidateIf(o => o.type === BankDetailsType.CARD)
  @Matches(/^\d{16}$/, { message: 'card_number must be 16 digits' })
  cardNumber?: string

  @ApiProperty({ required: false, example: '+79001234567' })
  @ValidateIf(o => o.type === BankDetailsType.SBP)
  @Matches(/^\+7\d{10}$/, { message: 'sbp_phone must be +7XXXXXXXXXX' })
  sbpPhone?: string

  @ApiProperty({ required: false })
  @IsString()
  @IsString()
  bankName?: string
}

export class SellerKycDto {
  @ApiProperty({ example: 'Иван Петров' })
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  name: string

  @ApiProperty({ example: 'ivan@example.com' })
  @IsEmail()
  email: string

  @ApiProperty({ example: '4500' })
  @Matches(/^\d{4}$/, { message: 'passportSeries must be 4 digits' })
  passportSeries: string

  @ApiProperty({ example: '123456' })
  @Matches(/^\d{6}$/, { message: 'passportNumber must be 6 digits' })
  passportNumber: string

  @ApiProperty()
  bankDetails: BankDetailsDto
}
