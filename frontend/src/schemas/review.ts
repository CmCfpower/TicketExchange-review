import { z } from 'zod'

export const reviewSchema = z.object({
  rating: z
    .number({ invalid_type_error: 'Поставьте оценку' })
    .int()
    .min(1, 'Минимальная оценка — 1')
    .max(5, 'Максимальная оценка — 5'),

  comment: z
    .string()
    .max(500, 'Максимум 500 символов')
    .optional(),
})

export type ReviewFormData = z.infer<typeof reviewSchema>
