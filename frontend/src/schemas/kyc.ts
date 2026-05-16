import { z } from 'zod'

const INN_RE = /^\d{10}(\d{2})?$/   // 10 цифр (физлицо/ИП) или 12 (физлицо)
const PHONE_RE = /^\+7\d{10}$/

export const kycSchema = z.object({
  lastName: z
    .string()
    .min(2, 'Укажите фамилию')
    .max(50, 'Максимум 50 символов'),

  firstName: z
    .string()
    .min(2, 'Укажите имя')
    .max(50, 'Максимум 50 символов'),

  middleName: z
    .string()
    .max(50, 'Максимум 50 символов')
    .optional(),

  birthDate: z
    .string()
    .min(1, 'Укажите дату рождения')
    .refine((d) => {
      const date = new Date(d)
      const now = new Date()
      const age = now.getFullYear() - date.getFullYear()
      return age >= 18
    }, 'Необходимо быть старше 18 лет'),

  phone: z
    .string()
    .regex(PHONE_RE, 'Формат: +7XXXXXXXXXX'),

  inn: z
    .string()
    .regex(INN_RE, 'ИНН: 10 или 12 цифр')
    .optional()
    .or(z.literal('')),

  bankAccount: z
    .string()
    .regex(/^\d{20}$/, 'Расчётный счёт: 20 цифр'),

  bik: z
    .string()
    .regex(/^\d{9}$/, 'БИК: 9 цифр'),

  consentPersonalData: z
    .boolean()
    .refine((v) => v === true, 'Необходимо согласие на обработку данных'),
})

export type KycFormData = z.infer<typeof kycSchema>
