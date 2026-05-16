import { Module, Global } from '@nestjs/common'
import { YukassaService } from './yukassa.service'

@Global()
@Module({
  providers: [YukassaService],
  exports: [YukassaService],
})
export class PaymentsModule {}
