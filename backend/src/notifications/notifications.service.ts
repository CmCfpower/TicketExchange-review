import { Injectable, Logger } from '@nestjs/common'
import { OnEvent } from '@nestjs/event-emitter'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Notification, NotificationType } from './entities/notification.entity'
import { User } from '../users/entities/user.entity'
import { EmailService } from './email.service'
import { SmsService } from '../auth/sms.service'

// ── Event payload types ──────────────────────
export interface NotificationEvent {
  type: NotificationType
  userId: string
  email?: string
  phone?: string
  title: string
  body: string
  emailHtml?: string
  sendSms?: boolean
  payload?: Record<string, any>
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name)
  private readonly delayed = new Map<string, NodeJS.Timeout>()

  constructor(
    @InjectRepository(Notification)
    private readonly notifRepo: Repository<Notification>,
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    private readonly emailService: EmailService,
    private readonly smsService: SmsService,
  ) {}

  // ── Core dispatch ─────────────────────────────
  @OnEvent('notification.*', { async: true })
  async handleNotificationEvent(event: NotificationEvent) {
    try {
      await this.dispatch(event)
    } catch (e) {
      this.logger.error(`Ошибка обработки уведомления ${event.type}`, e)
    }
  }

  async dispatch(event: NotificationEvent) {
    // 1. In-app
    await this.notifRepo.save(
      this.notifRepo.create({
        userId: event.userId,
        type: event.type,
        title: event.title,
        body: event.body,
        payload: event.payload ?? {},
        isRead: false,
      }),
    )

    // 2. Email
    if (event.email && event.emailHtml) {
      await this.emailService.send({
        to: event.email,
        subject: event.title,
        html: event.emailHtml,
      })
    }

    // 3. SMS (только для критических событий)
    if (event.sendSms && event.phone) {
      await this.smsService.send(event.phone, event.body)
    }
  }

  // ── Domain events ─────────────────────────────
  @OnEvent('transaction.payment_received')
  async onPaymentReceived(data: {
    sellerId: string; listingTitle: string; grossAmount: number
  }) {
    const seller = await this.usersRepo.findOne({ where: { id: data.sellerId } })
    if (!seller) return
    const amount = (data.grossAmount / 100).toFixed(0)
    const tpl = this.emailService.paymentReceived(data.listingTitle, amount)
    await this.dispatch({
      type: NotificationType.PAYMENT_RECEIVED,
      userId: seller.id,
      email: seller.email ?? undefined,
      phone: seller.phone,
      title: tpl.subject,
      body: `Оплата ₽${amount} получена. Передайте билет «${data.listingTitle}» в течение 24 часов.`,
      emailHtml: tpl.html,
      sendSms: true,
    })
  }

  @OnEvent('transaction.ticket_delivered')
  async onTicketDelivered(data: {
    buyerId: string; listingTitle: string; transactionId: string
  }) {
    const buyer = await this.usersRepo.findOne({ where: { id: data.buyerId } })
    if (!buyer) return
    const tpl = this.emailService.ticketDelivered(data.listingTitle)
    await this.dispatch({
      type: NotificationType.TICKET_DELIVERED,
      userId: buyer.id,
      email: buyer.email ?? undefined,
      title: tpl.subject,
      body: `Продавец передал билет «${data.listingTitle}». Подтвердите получение.`,
      emailHtml: tpl.html,
      payload: { transactionId: data.transactionId },
    })

    // Запланировать напоминание через 22 часа
    this.scheduleConfirmReminder(data.buyerId, buyer.email, buyer.phone, data.listingTitle, data.transactionId)
  }

  @OnEvent('transaction.payout_85')
  async onPayout85(data: {
    sellerId: string; listingTitle: string; amount: number
  }) {
    const seller = await this.usersRepo.findOne({ where: { id: data.sellerId } })
    if (!seller) return
    const amountStr = (data.amount / 100).toFixed(0)
    const tpl = this.emailService.payout85Sent(data.listingTitle, amountStr)
    await this.dispatch({
      type: NotificationType.PAYOUT_85_SENT,
      userId: seller.id,
      email: seller.email ?? undefined,
      phone: seller.phone,
      title: tpl.subject,
      body: `₽${amountStr} отправлены за продажу «${data.listingTitle}».`,
      emailHtml: tpl.html,
      sendSms: true,
    })
  }

  @OnEvent('transaction.payout_15')
  async onPayout15(data: {
    sellerId: string; listingTitle: string; amount: number
  }) {
    const seller = await this.usersRepo.findOne({ where: { id: data.sellerId } })
    if (!seller) return
    const amountStr = (data.amount / 100).toFixed(0)
    const tpl = this.emailService.payout15Sent(data.listingTitle, amountStr)
    await this.dispatch({
      type: NotificationType.PAYOUT_15_SENT,
      userId: seller.id,
      email: seller.email ?? undefined,
      phone: seller.phone,
      title: tpl.subject,
      body: `Резерв ₽${amountStr} выплачен за «${data.listingTitle}».`,
      emailHtml: tpl.html,
      sendSms: true,
    })
  }

  @OnEvent('dispute.opened')
  async onDisputeOpened(data: {
    buyerId: string; sellerId: string
    buyerEmail?: string; sellerEmail?: string
    listingTitle: string
  }) {
    const [buyer, seller] = await Promise.all([
      this.usersRepo.findOne({ where: { id: data.buyerId } }),
      this.usersRepo.findOne({ where: { id: data.sellerId } }),
    ])

    if (buyer) {
      const tpl = this.emailService.disputeOpened(data.listingTitle, 'buyer')
      await this.dispatch({
        type: NotificationType.DISPUTE_OPENED,
        userId: buyer.id,
        email: buyer.email ?? undefined,
        title: tpl.subject,
        body: `Ваша претензия по «${data.listingTitle}» принята.`,
        emailHtml: tpl.html,
      })
    }

    if (seller) {
      const tpl = this.emailService.disputeOpened(data.listingTitle, 'seller')
      await this.dispatch({
        type: NotificationType.DISPUTE_OPENED,
        userId: seller.id,
        email: seller.email ?? undefined,
        title: tpl.subject,
        body: `По сделке «${data.listingTitle}» открыта претензия. Ответьте в течение 48 часов.`,
        emailHtml: tpl.html,
      })
    }
  }

  @OnEvent('dispute.resolved')
  async onDisputeResolved(data: {
    buyerId: string; sellerId: string; listingTitle: string; resolution: string
  }) {
    const [buyer, seller] = await Promise.all([
      this.usersRepo.findOne({ where: { id: data.buyerId } }),
      this.usersRepo.findOne({ where: { id: data.sellerId } }),
    ])

    for (const user of [buyer, seller].filter(Boolean) as NonNullable<typeof buyer>[]) {
      const tpl = this.emailService.disputeResolved(data.listingTitle, data.resolution)
      await this.dispatch({
        type: NotificationType.DISPUTE_RESOLVED,
        userId: user.id,
        email: user.email ?? undefined,
        phone: user.phone,
        title: tpl.subject,
        body: `Решение по претензии за «${data.listingTitle}» вынесено.`,
        emailHtml: tpl.html,
        sendSms: true,
      })
    }
  }

  @OnEvent('listing.published')
  async onListingPublished(data: { sellerId: string; listingTitle: string }) {
    const seller = await this.usersRepo.findOne({ where: { id: data.sellerId } })
    if (!seller) return
    const tpl = this.emailService.listingPublished(data.listingTitle)
    await this.dispatch({
      type: NotificationType.LISTING_PUBLISHED,
      userId: seller.id,
      email: seller.email ?? undefined,
      title: tpl.subject,
      body: `Объявление «${data.listingTitle}» опубликовано.`,
      emailHtml: tpl.html,
    })
  }

  @OnEvent('user.blocked')
  async onUserBlocked(data: { userId: string }) {
    const user = await this.usersRepo.findOne({ where: { id: data.userId } })
    if (!user) return
    const tpl = this.emailService.accountBlocked()
    await this.dispatch({
      type: NotificationType.ACCOUNT_BLOCKED,
      userId: user.id,
      email: user.email ?? undefined,
      title: tpl.subject,
      body: 'Ваш аккаунт заблокирован.',
      emailHtml: tpl.html,
    })
  }

  // ── Scheduled: event reminder (3 days before) ─
  scheduleEventReminder(
    buyerId: string,
    email: string | null,
    listingTitle: string,
    eventDate: Date,
  ) {
    const delay = eventDate.getTime() - 3 * 24 * 60 * 60 * 1000 - Date.now()
    if (delay <= 0) return

    const key = `event-reminder:${buyerId}:${eventDate.toISOString()}`
    if (this.delayed.has(key)) return

    const timer = setTimeout(async () => {
      this.delayed.delete(key)
      const tpl = this.emailService.eventReminder(
        listingTitle,
        eventDate.toLocaleDateString('ru-RU'),
      )
      await this.dispatch({
        type: NotificationType.EVENT_REMINDER,
        userId: buyerId,
        email: email ?? undefined,
        title: tpl.subject,
        body: `Мероприятие «${listingTitle}» через 3 дня.`,
        emailHtml: tpl.html,
      })
    }, delay)

    this.delayed.set(key, timer)
  }

  // ── Scheduled: confirm reminder (22h after delivery) ─
  private scheduleConfirmReminder(
    buyerId: string,
    email: string | null,
    phone: string,
    listingTitle: string,
    transactionId: string,
  ) {
    const delay = 22 * 60 * 60 * 1000
    const key = `confirm-reminder:${transactionId}`
    if (this.delayed.has(key)) return

    const timer = setTimeout(async () => {
      this.delayed.delete(key)
      const tpl = this.emailService.confirmReminder(listingTitle)
      await this.dispatch({
        type: NotificationType.CONFIRM_REMINDER,
        userId: buyerId,
        email: email ?? undefined,
        title: tpl.subject,
        body: `Осталось 2 часа до автоподтверждения билета «${listingTitle}».`,
        emailHtml: tpl.html,
        payload: { transactionId },
      })
    }, delay)

    this.delayed.set(key, timer)
  }

  // ── In-app API ────────────────────────────────
  async getUserNotifications(userId: string, page = 1, limit = 20) {
    const [data, total] = await this.notifRepo.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    })
    return { data, meta: { total, page, limit } }
  }

  async markRead(userId: string, ids: string[]) {
    if (!ids.length) return
    await this.notifRepo
      .createQueryBuilder()
      .update()
      .set({ isRead: true })
      .where('user_id = :userId', { userId })
      .andWhere('id IN (:...ids)', { ids })
      .execute()
  }

  async getUnreadCount(userId: string): Promise<number> {
    return this.notifRepo.count({ where: { userId, isRead: false } })
  }
}
