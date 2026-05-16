import { IsArray, IsUUID } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'

export class MarkReadDto {
  @ApiProperty({ type: [String], description: 'ID уведомлений для отметки прочитанными' })
  @IsArray()
  @IsUUID('4', { each: true })
  ids: string[]
}
