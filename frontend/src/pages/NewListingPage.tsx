import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { listingSchema, ListingFormData } from '@/schemas/listing'
import { sellerApi } from '@/api/seller'
import { Button, Input, PriceInput, FileUpload, FormField, useToast } from '@/components/ui'
import { PageLayout } from '@/components/layout/PageLayout'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import { reachGoal } from '@/lib/analytics'

const CITIES = [
  'Москва', 'Санкт-Петербург', 'Новосибирск', 'Екатеринбург', 'Казань',
  'Нижний Новгород', 'Челябинск', 'Самара', 'Уфа', 'Ростов-на-Дону',
  'Краснодар', 'Воронеж', 'Пермь', 'Красноярск', 'Омск',
]

const CATEGORIES = [
  { value: 'concert', label: 'Концерт' },
  { value: 'sport', label: 'Спорт' },
  { value: 'theater', label: 'Театр' },
  { value: 'standup', label: 'Стендап' },
  { value: 'other', label: 'Другое' },
] as const

function NewListingContent() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [ticketFile, setTicketFile] = useState<File | null>(null)
  const [uploadProgress, setUploadProgress] = useState<number | undefined>()
  const [submitting, setSubmitting] = useState(false)

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
  } = useForm<ListingFormData>({
    resolver: zodResolver(listingSchema),
    defaultValues: { quantity: 1 },
  })

  const nominalPrice = watch('nominalPrice') || 0

  const onSubmit = async (data: ListingFormData) => {
    if (!ticketFile) {
      toast({ type: 'error', message: 'Прикрепите файл билета' })
      return
    }

    setSubmitting(true)
    setUploadProgress(0)

    try {
      const form = new FormData()
      form.append('title', data.title)
      form.append('eventDate', data.eventDate)
      form.append('venue', data.venue)
      form.append('city', data.city)
      form.append('category', data.category)
      form.append('nominalPrice', String(data.nominalPrice))
      form.append('salePrice', String(data.price))
      form.append('seatInfo', [data.section, data.row, data.seat].filter(Boolean).join(', '))
      form.append('file', ticketFile)

      const listing = await sellerApi.createListing(form)

      await fetch(listing.presignedUploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': ticketFile.type },
        body: ticketFile,
      })
      setUploadProgress(100)

      await sellerApi.confirmUpload(listing.id, ticketFile.name)

      reachGoal('listing_created')
      toast({ type: 'success', message: 'Объявление создано!' })
      navigate(`/account/listings/${listing.id}`)
    } catch (e: any) {
      toast({ type: 'error', message: e?.response?.data?.message ?? 'Ошибка создания объявления' })
      setUploadProgress(undefined)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-2xl font-bold text-neutral-900">Новое объявление</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        {/* Basic info */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <p className="mb-4 text-sm font-semibold text-neutral-700">О мероприятии</p>
          <div className="flex flex-col gap-4">
            <Input
              label="Название мероприятия"
              required
              placeholder="Например: Концерт Земфиры"
              error={errors.title?.message}
              {...register('title')}
            />

            <div className="flex gap-3">
              <FormField label="Дата и время" required error={errors.eventDate?.message} className="flex-1">
                <input
                  type="datetime-local"
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
                  {...register('eventDate')}
                />
              </FormField>

              <FormField label="Категория" required error={errors.category?.message} className="flex-1">
                <select
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
                  {...register('category')}
                >
                  <option value="">Выберите...</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </FormField>
            </div>

            <Input
              label="Место проведения"
              required
              placeholder="Название площадки"
              error={errors.venue?.message}
              {...register('venue')}
            />

            <FormField label="Город" required error={errors.city as any}>
              <select
                className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
                {...register('city' as any)}
              >
                <option value="">Выберите город...</option>
                {CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </FormField>

            <div className="flex gap-3">
              <Input
                label="Секция"
                placeholder="A"
                className="flex-1"
                {...register('section')}
              />
              <Input
                label="Ряд"
                placeholder="12"
                className="flex-1"
                {...register('row')}
              />
              <Input
                label="Место"
                placeholder="5"
                className="flex-1"
                {...register('seat')}
              />
            </div>
          </div>
        </div>

        {/* Pricing */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <p className="mb-4 text-sm font-semibold text-neutral-700">Цена</p>
          <div className="flex flex-col gap-4">
            <Controller
              name="nominalPrice"
              control={control}
              render={({ field }) => (
                <FormField label="Номинал билета (₽)" required error={errors.nominalPrice?.message}>
                  <input
                    type="number"
                    min={1}
                    placeholder="2000"
                    value={field.value || ''}
                    onChange={(e) => field.onChange(e.target.value ? +e.target.value : undefined)}
                    className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
                  />
                </FormField>
              )}
            />

            <Controller
              name="price"
              control={control}
              render={({ field }) => (
                <PriceInput
                  label="Цена продажи"
                  nominalPrice={nominalPrice}
                  value={field.value || 0}
                  onChange={field.onChange}
                  error={errors.price?.message}
                />
              )}
            />
          </div>
        </div>

        {/* Ticket file */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <p className="mb-4 text-sm font-semibold text-neutral-700">Файл билета</p>
          <FileUpload
            file={ticketFile}
            onFileSelect={setTicketFile}
            onFileRemove={() => { setTicketFile(null); setUploadProgress(undefined) }}
            progress={uploadProgress}
          />
          <p className="mt-2 text-xs text-neutral-400">
            Файл будет зашифрован и передан покупателю только после оплаты. SHA-256 хэш фиксируется при создании объявления.
          </p>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="md"
          loading={submitting}
          className="w-full"
        >
          Опубликовать объявление
        </Button>
      </form>
    </div>
  )
}

export default function NewListingPage() {
  return (
    <ProtectedRoute>
      <PageLayout>
        <NewListingContent />
      </PageLayout>
    </ProtectedRoute>
  )
}
