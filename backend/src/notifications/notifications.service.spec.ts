import { Test, TestingModule } from '@nestjs/testing'
import { getRepositoryToken } from '@nestjs/typeorm'
import { NotificationsService, NotificationEvent } from './notifications.service'
import { Notification, NotificationType } from './entities/notification.entity'
import { EmailService } from './email.service'
import { SmsService } from '../auth/sms.service'
import { User, UserRole, KycStatus } from '../users/entities/user.entity'

const mockUser = (overrides = {}): User => ({
  id: 'user-1', phone: '+79001234567', email: 'user@test.com',
  name: 'Тест', role: UserRole.BUYER, kycStatus: KycStatus.BASIC,
  passportEncrypted: null, bankDetails: null, ratingAvg: 0,
  dealsCount: 0, disputeCount: 0, isBlocked: false, emailVerifiedAt: null,
  createdAt: new Date(), updatedAt: new Date(), ...overrides,
})

const mockNotifRepo = {
  save: jest.fn(), create: jest.fn(),
  findAndCount: jest.fn(), count: jest.fn(),
  createQueryBuilder: jest.fn(),
}
const mockUsersRepo = { findOne: jest.fn() }
const mockEmailService = {
  send: jest.fn(),
  paymentReceived: jest.fn().mockReturnValue({ subject: 'Оплата', html: '<p>html</p>' }),
  ticketDelivered: jest.fn().mockReturnValue({ subject: 'Билет', html: '<p>html</p>' }),
  disputeOpened: jest.fn().mockReturnValue({ subject: 'Спор', html: '<p>html</p>' }),
  disputeResolved: jest.fn().mockReturnValue({ subject: 'Решение', html: '<p>html</p>' }),
  payout85Sent: jest.fn().mockReturnValue({ subject: 'Выплата', html: '<p>html</p>' }),
  payout15Sent: jest.fn().mockReturnValue({ subject: 'Резерв', html: '<p>html</p>' }),
  listingPublished: jest.fn().mockReturnValue({ subject: 'Публикация', html: '<p>html</p>' }),
  accountBlocked: jest.fn().mockReturnValue({ subject: 'Блок', html: '<p>html</p>' }),
  confirmReminder: jest.fn().mockReturnValue({ subject: 'Напоминание', html: '<p>html</p>' }),
  eventReminder: jest.fn().mockReturnValue({ subject: 'Событие', html: '<p>html</p>' }),
}
const mockSmsService = { send: jest.fn() }

describe('NotificationsService', () => {
  let service: NotificationsService

  beforeEach(async () => {
    jest.clearAllMocks()
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: getRepositoryToken(Notification), useValue: mockNotifRepo },
        { provide: getRepositoryToken(User), useValue: mockUsersRepo },
        { provide: EmailService, useValue: mockEmailService },
        { provide: SmsService, useValue: mockSmsService },
      ],
    }).compile()
    service = module.get<NotificationsService>(NotificationsService)
  })

  describe('dispatch', () => {
    it('сохраняет in-app уведомление для каждого события', async () => {
      mockNotifRepo.create.mockReturnValue({ id: 'notif-1' })
      mockNotifRepo.save.mockResolvedValue({ id: 'notif-1' })
      mockEmailService.send.mockResolvedValue(undefined)

      const event: NotificationEvent = {
        type: NotificationType.PAYMENT_RECEIVED,
        userId: 'user-1',
        email: 'user@test.com',
        title: 'Оплата получена',
        body: 'Тест',
        emailHtml: '<p>html</p>',
      }

      await service.dispatch(event)
      expect(mockNotifRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'user-1', type: NotificationType.PAYMENT_RECEIVED }),
      )
      expect(mockEmailService.send).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'user@test.com' }),
      )
    })

    it('отправляет SMS только при sendSms=true', async () => {
      mockNotifRepo.create.mockReturnValue({})
      mockNotifRepo.save.mockResolvedValue({})
      mockEmailService.send.mockResolvedValue(undefined)
      mockSmsService.send.mockResolvedValue(undefined)

      await service.dispatch({
        type: NotificationType.PAYMENT_RECEIVED,
        userId: 'user-1',
        phone: '+79001234567',
        title: 'Тест',
        body: 'Тест',
        sendSms: true,
      })
      expect(mockSmsService.send).toHaveBeenCalledWith('+79001234567', 'Тест')
    })

    it('не отправляет SMS при sendSms=false', async () => {
      mockNotifRepo.create.mockReturnValue({})
      mockNotifRepo.save.mockResolvedValue({})

      await service.dispatch({
        type: NotificationType.LISTING_PUBLISHED,
        userId: 'user-1',
        title: 'Тест',
        body: 'Тест',
        sendSms: false,
      })
      expect(mockSmsService.send).not.toHaveBeenCalled()
    })
  })

  describe('onPaymentReceived', () => {
    it('отправляет уведомление продавцу при оплате', async () => {
      mockUsersRepo.findOne.mockResolvedValue(mockUser({ id: 'seller-1' }))
      mockNotifRepo.create.mockReturnValue({})
      mockNotifRepo.save.mockResolvedValue({})
      mockEmailService.send.mockResolvedValue(undefined)
      mockSmsService.send.mockResolvedValue(undefined)

      await service.onPaymentReceived({
        sellerId: 'seller-1',
        listingTitle: 'Щелкунчик',
        grossAmount: 272500,
      })

      expect(mockEmailService.paymentReceived).toHaveBeenCalledWith('Щелкунчик', '2725')
      expect(mockSmsService.send).toHaveBeenCalled()
    })
  })

  describe('getUserNotifications', () => {
    it('возвращает только уведомления данного пользователя', async () => {
      const notifs = [
        { id: 'n-1', userId: 'user-1', type: NotificationType.LISTING_PUBLISHED },
      ]
      mockNotifRepo.findAndCount.mockResolvedValue([notifs, 1])

      const result = await service.getUserNotifications('user-1', 1, 20)
      expect(result.data).toHaveLength(1)
      expect(result.meta.total).toBe(1)
    })
  })

  describe('markRead', () => {
    it('вызывает update запрос с правильными условиями', async () => {
      const qb = {
        update: jest.fn().mockReturnThis(),
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({ affected: 2 }),
      }
      mockNotifRepo.createQueryBuilder.mockReturnValue(qb)

      await service.markRead('user-1', ['n-1', 'n-2'])
      expect(qb.execute).toHaveBeenCalled()
    })

    it('не делает запрос при пустом списке id', async () => {
      await service.markRead('user-1', [])
      expect(mockNotifRepo.createQueryBuilder).not.toHaveBeenCalled()
    })
  })
})
