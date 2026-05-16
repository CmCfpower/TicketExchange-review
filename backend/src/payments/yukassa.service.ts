import { Injectable, Logger, BadGatewayException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import axios, { AxiosInstance } from 'axios'
import { createHmac, timingSafeEqual } from 'crypto'

export interface YukassaPaymentResult {
  id: string
  status: string
  confirmationUrl: string
}

@Injectable()
export class YukassaService {
  private readonly client: AxiosInstance
  private readonly shopId: string
  private readonly secretKey: string
  private readonly webhookSecret: string
  private readonly logger = new Logger(YukassaService.name)

  constructor(private readonly cfg: ConfigService) {
    this.shopId = cfg.get('YUKASSA_SHOP_ID', 'test_shop')
    this.secretKey = cfg.get('YUKASSA_SECRET_KEY', 'test_key')
    this.webhookSecret = cfg.get('YUKASSA_WEBHOOK_SECRET', '')

    const baseURL = cfg.get('YUKASSA_API_URL', 'https://api.yookassa.ru/v3')
    this.client = axios.create({
      baseURL,
      auth: { username: this.shopId, password: this.secretKey },
      timeout: 10_000,
    })
  }

  // ── Create payment (capture: false = заморозка) ──
  async createPayment(params: {
    transactionId: string
    grossAmount: number
    sellerPayout85: number
    sellerYukassaId: string
    listingId: string
    returnUrl: string
  }): Promise<YukassaPaymentResult> {
    const gross = this.kopToRub(params.grossAmount)
    const payout = this.kopToRub(params.sellerPayout85)
    const fee = (Number(gross) - Number(payout)).toFixed(2)

    try {
      const { data } = await this.client.post(
        '/payments',
        {
          amount: { value: gross, currency: 'RUB' },
          capture: false,
          enforce_challenge: true,
          confirmation: { type: 'redirect', return_url: params.returnUrl },
          metadata: {
            transaction_id: params.transactionId,
            listing_id: params.listingId,
          },
          transfers: [
            {
              account_id: params.sellerYukassaId,
              amount: { value: payout, currency: 'RUB' },
              platform_fee_amount: { value: fee, currency: 'RUB' },
            },
          ],
        },
        { headers: { 'Idempotency-Key': params.transactionId } },
      )
      return {
        id: data.id,
        status: data.status,
        confirmationUrl: data.confirmation?.confirmation_url ?? '',
      }
    } catch (err) {
      this.logger.error('ЮKassa createPayment error', err?.response?.data)
      throw new BadGatewayException('Ошибка создания платежа')
    }
  }

  // ── Capture 85% ──────────────────────────────────
  async capturePayment(yukassaPaymentId: string, amount: number): Promise<void> {
    try {
      await this.client.post(
        `/payments/${yukassaPaymentId}/capture`,
        { amount: { value: this.kopToRub(amount), currency: 'RUB' } },
        { headers: { 'Idempotency-Key': `capture-${yukassaPaymentId}` } },
      )
    } catch (err) {
      this.logger.error('ЮKassa capture error', err?.response?.data)
      throw new BadGatewayException('Ошибка подтверждения платежа')
    }
  }

  // ── Cancel payment ────────────────────────────────
  async cancelPayment(yukassaPaymentId: string): Promise<void> {
    try {
      await this.client.post(
        `/payments/${yukassaPaymentId}/cancel`,
        {},
        { headers: { 'Idempotency-Key': `cancel-${yukassaPaymentId}` } },
      )
    } catch (err) {
      this.logger.warn('ЮKassa cancel error (ignoring)', err?.response?.data)
    }
  }

  // ── Refund ────────────────────────────────────────
  async refundPayment(yukassaPaymentId: string, amount: number): Promise<void> {
    try {
      await this.client.post(
        '/refunds',
        {
          payment_id: yukassaPaymentId,
          amount: { value: this.kopToRub(amount), currency: 'RUB' },
        },
        { headers: { 'Idempotency-Key': `refund-${yukassaPaymentId}` } },
      )
    } catch (err) {
      this.logger.error('ЮKassa refund error', err?.response?.data)
      throw new BadGatewayException('Ошибка возврата платежа')
    }
  }

  // ── Webhook signature verification ───────────────
  verifyWebhookSignature(rawBody: Buffer, signature: string): boolean {
    if (!this.webhookSecret) {
      // SEC-001: In production, reject all webhooks without a configured secret
      if (process.env.NODE_ENV === 'production') {
        this.logger.error('YUKASSA_WEBHOOK_SECRET is not set — rejecting webhook')
        return false
      }
      return true // dev/test only
    }
    if (!signature) return false
    const expected = createHmac('sha256', this.webhookSecret)
      .update(rawBody)
      .digest('hex')
    // SEC-001: Use timing-safe comparison to prevent timing attacks
    try {
      return timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'))
    } catch {
      return false
    }
  }

  private kopToRub(kopecks: number): string {
    return (kopecks / 100).toFixed(2)
  }
}
