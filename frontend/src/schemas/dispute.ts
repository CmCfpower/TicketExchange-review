import { z } from 'zod'

export const disputeSchema = z.object({
  reason: z.enum(['not_scanned', 'wrong_event', 'not_delivered'], {
    errorMap: () => ({ message: 'Выберите причину претензии' }),
  }),

  description: z
    .string()
    .min(20, 'Опишите ситуацию подробнее (минимум 20 символов)')
    .max(2000, 'Максимум 2000 символов'),

  evidenceUrls: z
    .array(z.string().url())
    .max(5, 'Максимум 5 файлов')
    .optional(),
})

export type DisputeFormData = z.infer<typeof disputeSchema>
