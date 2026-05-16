import { z } from 'zod'
import { MAX_PRICE_MULTIPLIER } from '@/lib/utils'

export const listingSchema = z.object({
  title: z
    .string()
    .min(5, 'Минимум 5 символов')
    .max(120, 'Максимум 120 символов'),

  description: z
    .string()
    .max(1000, 'Максимум 1000 символов')
    .optional(),

  eventDate: z
    .string()
    .min(1, 'Укажите дату мероприятия'),

  venue: z
    .string()
    .min(2, 'Укажите место проведения')
    .max(200, 'Максимум 200 символов'),

  city: z
    .string()
    .min(2, 'Укажите город')
    .max(100, 'Максимум 100 символов'),

  category: z.enum(['concert', 'sport', 'theater', 'standup', 'other'], {
    errorMap: () => ({ message: 'Выберите категорию' }),
  }),

  nominalPrice: z
    .number({ invalid_type_error: 'Введите число' })
    .positive('Цена должна быть больше нуля'),

  price: z
    .number({ invalid_type_error: 'Введите число' })
    .positive('Цена должна быть больше нуля'),

  quantity: z
    .number({ invalid_type_error: 'Введите число' })
    .int('Только целые числа')
    .min(1, 'Минимум 1 билет')
    .max(10, 'Максимум 10 билетов'),

  row: z.string().max(10, 'Максимум 10 символов').optional(),
  seat: z.string().max(10, 'Максимум 10 символов').optional(),
  section: z.string().max(50, 'Максимум 50 символов').optional(),
}).superRefine((data, ctx) => {
  if (data.price > data.nominalPrice * MAX_PRICE_MULTIPLIER) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['price'],
      message: `Цена не может превышать номинал более чем на ${Math.round((MAX_PRICE_MULTIPLIER - 1) * 100)}%`,
    })
  }
})

export type ListingFormData = z.infer<typeof listingSchema>
