import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import axios from 'axios'

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name)

  constructor(private readonly cfg: ConfigService) {}

  async send(phone: string, message: string): Promise<void> {
    const login = this.cfg.get('SMSC_LOGIN')
    const password = this.cfg.get('SMSC_PASSWORD')

    if (!login || !password) {
      this.logger.warn(`[SMS MOCK] to=${phone}: ${message}`)
      return
    }

    try {
      await axios.get('https://smsc.ru/sys/send.php', {
        params: {
          login,
          psw: password,
          phones: phone,
          mes: message,
          charset: 'utf-8',
          fmt: 3,
        },
        timeout: 5000,
      })
    } catch (err) {
      this.logger.error(`Ошибка отправки SMS на ${phone}: ${err.message}`)
    }
  }
}
