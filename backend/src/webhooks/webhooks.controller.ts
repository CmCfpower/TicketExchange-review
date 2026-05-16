import {
  Controller, Post, Req, RawBodyRequest,
  BadRequestException, HttpCode, Logger,
} from '@nestjs/common'
import { ApiTags, ApiOperation } from '@nestjs/swagger'
import { Request } from 'express'
import { YukassaService } from '../payments/yukassa.service'
import { TransactionsService } from '../transactions/transactions.service'

@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name)

  constructor(
    private readonly yukassa: YukassaService,
    private readonly txService: TransactionsService,
  ) {}

  @Post('yukassa')
  @HttpCode(200)
  @ApiOperation({ summary: 'Webhook от ЮKassa' })
  async yukassaWebhook(@Req() req: RawBodyRequest<Request>) {
    const signature = req.headers['x-yukassa-signature'] as string ?? ''
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body))

    if (!this.yukassa.verifyWebhookSignature(rawBody, signature)) {
      throw new BadRequestException('Недействительная подпись webhook')
    }

    const event = req.body
    const paymentId = event?.object?.id

    this.logger.log(`Webhook: ${event?.event} payment=${paymentId}`)

    switch (event?.event) {
      case 'payment.succeeded':
        await this.txService.handlePaymentSucceeded(paymentId)
        break
      case 'payment.canceled':
        await this.txService.handlePaymentCancelled(paymentId)
        break
      case 'refund.succeeded':
        await this.txService.handleRefundSucceeded(paymentId)
        break
      default:
        this.logger.warn(`Неизвестное событие: ${event?.event}`)
    }

    return { status: 'ok' }
  }
}
