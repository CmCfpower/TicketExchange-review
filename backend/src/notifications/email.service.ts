import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import axios from 'axios'

export interface EmailPayload {
  to: string
  subject: string
  html: string
}

const RETRY_DELAYS = [5_000, 30_000, 300_000] // 5с, 30с, 5мин

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name)
  private readonly apiKey: string
  private readonly from: string

  constructor(private readonly cfg: ConfigService) {
    this.apiKey = cfg.get('UNISENDER_API_KEY', '')
    this.from = cfg.get('EMAIL_FROM', 'noreply@ticketexchange.ru')
  }

  async send(payload: EmailPayload, attempt = 0): Promise<void> {
    if (!this.apiKey) {
      this.logger.debug(`[EMAIL MOCK] to=${payload.to} subject="${payload.subject}"`)
      return
    }

    try {
      await axios.post(
        'https://api.unisender.com/ru/api/sendEmail',
        null,
        {
          params: {
            api_key: this.apiKey,
            format: 'json',
            email: payload.to,
            sender_name: 'Биржа Билетов',
            sender_email: this.from,
            subject: payload.subject,
            body: payload.html,
            list_id: 1,
          },
          timeout: 10_000,
        },
      )
    } catch (err) {
      this.logger.error(`Ошибка отправки email (попытка ${attempt + 1}): ${err.message}`)
      if (attempt < RETRY_DELAYS.length) {
        setTimeout(() => this.send(payload, attempt + 1), RETRY_DELAYS[attempt])
      }
    }
  }

  // ── Templates ────────────────────────────────
  listingPublished(title: string) {
    return {
      subject: 'Объявление опубликовано',
      html: `<p>Ваше объявление <strong>«${title}»</strong> опубликовано и доступно покупателям.</p>`,
    }
  }

  paymentReceived(title: string, amount: string) {
    return {
      subject: '💳 Оплата получена — передайте билет',
      html: `<p>Покупатель оплатил билет <strong>«${title}»</strong> на сумму <strong>₽${amount}</strong>.</p>
             <p>У вас есть <strong>24 часа</strong>, чтобы передать файл билета через личный кабинет.</p>`,
    }
  }

  ticketDelivered(title: string) {
    return {
      subject: '🎫 Билет получен — подтвердите',
      html: `<p>Продавец передал билет <strong>«${title}»</strong>.</p>
             <p>Войдите в личный кабинет, скачайте файл и подтвердите получение. Через 24 часа произойдёт автоподтверждение.</p>`,
    }
  }

  confirmReminder(title: string) {
    return {
      subject: '⏰ Напоминание: подтвердите получение билета',
      html: `<p>Осталось 2 часа до автоподтверждения получения билета <strong>«${title}»</strong>.</p>
             <p>Если вы уже скачали файл — нажмите «Подтвердить получение» в личном кабинете.</p>`,
    }
  }

  payout85Sent(title: string, amount: string) {
    return {
      subject: '💰 Выплата отправлена',
      html: `<p>Средства за билет <strong>«${title}»</strong> в размере <strong>₽${amount}</strong> отправлены на вашу карту/счёт.</p>
             <p>Оставшиеся 15% будут выплачены через 7 дней после даты мероприятия при отсутствии претензий.</p>`,
    }
  }

  eventReminder(title: string, eventDate: string) {
    return {
      subject: `🎭 Напоминание: ${title} через 3 дня`,
      html: `<p>Напоминаем, что мероприятие <strong>«${title}»</strong> состоится <strong>${eventDate}</strong>.</p>
             <p>Ваш билет доступен в личном кабинете.</p>`,
    }
  }

  payout15Sent(title: string, amount: string) {
    return {
      subject: '💰 Резервная выплата отправлена',
      html: `<p>Окно претензий по сделке <strong>«${title}»</strong> закрыто.</p>
             <p>Резервные <strong>₽${amount}</strong> (15%) отправлены на ваш счёт.</p>`,
    }
  }

  disputeOpened(title: string, role: 'buyer' | 'seller') {
    const text = role === 'buyer'
      ? `Ваша претензия по сделке <strong>«${title}»</strong> принята. Администратор рассмотрит её в течение 5 рабочих дней.`
      : `По вашей сделке <strong>«${title}»</strong> открыта претензия. У вас есть 48 часов для ответа в личном кабинете.`
    return {
      subject: '⚠️ Открыта претензия',
      html: `<p>${text}</p>`,
    }
  }

  disputeResolved(title: string, resolution: string) {
    const resMap: Record<string, string> = {
      refund_buyer: 'Принято решение о возврате средств покупателю.',
      reject: 'Претензия отклонена. Средства выплачены продавцу.',
      refund_partial: 'Принято решение о частичном возврате.',
    }
    return {
      subject: '📋 Решение по претензии вынесено',
      html: `<p>По сделке <strong>«${title}»</strong> вынесено решение.</p>
             <p>${resMap[resolution] ?? resolution}</p>`,
    }
  }

  accountBlocked() {
    return {
      subject: '🔒 Аккаунт заблокирован',
      html: `<p>Ваш аккаунт на платформе «Биржа Билетов» был заблокирован.</p>
             <p>Если вы считаете это ошибкой, обратитесь в поддержку: support@ticketexchange.ru</p>`,
    }
  }
}
