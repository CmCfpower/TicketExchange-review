import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Shield } from 'lucide-react'
import { sellerApi, KycPayload } from '@/api/seller'
import { useAuth } from '@/context/AuthContext'
import { Button, Input, FormField, useToast } from '@/components/ui'
import { PageLayout } from '@/components/layout/PageLayout'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import { StepProgress } from '@/components/seller/StepProgress'
import { reachGoal } from '@/lib/analytics'

const STEPS = ['Данные', 'Паспорт', 'Реквизиты', 'Соглашение']

type PayoutMethod = 'card' | 'sbp'

function BecomeSellerContent() {
  const navigate = useNavigate()
  const { refetch } = useAuth()
  const { toast } = useToast()
  const [step, setStep] = useState(0)
  const [submitting, setSubmitting] = useState(false)

  // Step 1
  const [lastName, setLastName] = useState('')
  const [firstName, setFirstName] = useState('')
  const [middleName, setMiddleName] = useState('')
  const [email, setEmail] = useState('')

  // Step 2
  const [passportSeries, setPassportSeries] = useState('')
  const [passportNumber, setPassportNumber] = useState('')

  // Step 3
  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod>('sbp')
  const [payoutCard, setPayoutCard] = useState('')
  const [payoutPhone, setPayoutPhone] = useState('')

  // Step 4
  const [consentSeller, setConsentSeller] = useState(false)

  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => { reachGoal('kyc_started') }, [])

  const validateStep = (): boolean => {
    const e: Record<string, string> = {}
    if (step === 0) {
      if (!lastName.trim()) e.lastName = 'Обязательное поле'
      if (!firstName.trim()) e.firstName = 'Обязательное поле'
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'Укажите email'
    }
    if (step === 1) {
      if (!/^\d{4}$/.test(passportSeries)) e.passportSeries = 'Серия: 4 цифры'
      if (!/^\d{6}$/.test(passportNumber)) e.passportNumber = 'Номер: 6 цифр'
    }
    if (step === 2) {
      if (payoutMethod === 'card' && !/^\d{16}$/.test(payoutCard.replace(/\s/g, ''))) {
        e.payoutCard = 'Введите 16 цифр номера карты'
      }
      if (payoutMethod === 'sbp' && !/^\+7\d{10}$/.test(payoutPhone)) {
        e.payoutPhone = 'Формат: +7XXXXXXXXXX'
      }
    }
    if (step === 3 && !consentSeller) {
      e.consent = 'Необходимо принять условия'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const next = () => { if (validateStep()) setStep((s) => s + 1) }
  const back = () => setStep((s) => s - 1)

  const handleSubmit = async () => {
    if (!validateStep()) return
    setSubmitting(true)
    const payload: KycPayload = {
      lastName, firstName, middleName: middleName || undefined,
      email,
      passportSeries, passportNumber,
      payoutMethod,
      payoutCard: payoutMethod === 'card' ? payoutCard : undefined,
      payoutPhone: payoutMethod === 'sbp' ? payoutPhone : undefined,
      consentSeller,
    }
    try {
      await sellerApi.submitKyc(payload)
      reachGoal('kyc_completed')
      await refetch()
      toast({ type: 'success', message: 'Данные отправлены на проверку!' })
      navigate('/listings/new')
    } catch (e: any) {
      toast({ type: 'error', message: e?.response?.data?.message ?? 'Ошибка отправки. Попробуйте позже.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-6 flex flex-col items-center gap-2 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <Shield size={24} className="text-primary" />
        </div>
        <h1 className="text-2xl font-bold text-neutral-900">Стать продавцом</h1>
        <p className="text-sm text-neutral-500">Заполните данные для верификации. Это займёт 2 минуты.</p>
      </div>

      <div className="mb-8">
        <StepProgress steps={STEPS} current={step} />
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white p-6">
        {step === 0 && (
          <div className="flex flex-col gap-4">
            <p className="text-sm font-semibold text-neutral-700">Личные данные</p>
            <Input label="Фамилия" required value={lastName} onChange={(e) => setLastName(e.target.value)} error={errors.lastName} />
            <Input label="Имя" required value={firstName} onChange={(e) => setFirstName(e.target.value)} error={errors.firstName} />
            <Input label="Отчество" value={middleName} onChange={(e) => setMiddleName(e.target.value)} hint="Необязательно" />
            <Input label="Email" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
          </div>
        )}

        {step === 1 && (
          <div className="flex flex-col gap-4">
            <p className="text-sm font-semibold text-neutral-700">Паспортные данные</p>
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-3">
              <p className="text-xs text-primary">
                Данные хранятся в зашифрованном виде и используются только для выплат
              </p>
            </div>
            <div className="flex gap-3">
              <Input
                label="Серия"
                required
                placeholder="0000"
                maxLength={4}
                value={passportSeries}
                onChange={(e) => setPassportSeries(e.target.value.replace(/\D/g, ''))}
                error={errors.passportSeries}
                className="flex-1"
              />
              <Input
                label="Номер"
                required
                placeholder="000000"
                maxLength={6}
                value={passportNumber}
                onChange={(e) => setPassportNumber(e.target.value.replace(/\D/g, ''))}
                error={errors.passportNumber}
                className="flex-1"
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col gap-4">
            <p className="text-sm font-semibold text-neutral-700">Реквизиты для выплат</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPayoutMethod('sbp')}
                className={`flex-1 rounded-xl border p-3 text-sm font-medium transition-colors ${payoutMethod === 'sbp' ? 'border-primary bg-primary/5 text-primary' : 'border-neutral-200 text-neutral-600 hover:border-neutral-300'}`}
              >
                СБП
              </button>
              <button
                type="button"
                onClick={() => setPayoutMethod('card')}
                className={`flex-1 rounded-xl border p-3 text-sm font-medium transition-colors ${payoutMethod === 'card' ? 'border-primary bg-primary/5 text-primary' : 'border-neutral-200 text-neutral-600 hover:border-neutral-300'}`}
              >
                Карта
              </button>
            </div>

            {payoutMethod === 'sbp' ? (
              <Input
                label="Номер телефона для СБП"
                required
                placeholder="+7XXXXXXXXXX"
                type="tel"
                value={payoutPhone}
                onChange={(e) => setPayoutPhone(e.target.value)}
                error={errors.payoutPhone}
              />
            ) : (
              <Input
                label="Номер карты"
                required
                placeholder="0000 0000 0000 0000"
                inputMode="numeric"
                maxLength={19}
                value={payoutCard}
                onChange={(e) => setPayoutCard(e.target.value.replace(/[^\d\s]/g, ''))}
                error={errors.payoutCard}
              />
            )}
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-col gap-4">
            <p className="text-sm font-semibold text-neutral-700">Пользовательское соглашение</p>
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-500 leading-relaxed max-h-40 overflow-y-auto">
              <p className="font-medium text-neutral-700 mb-2">Условия продавца (краткое изложение)</p>
              <p>1. Продавец обязуется передавать подлинные билеты в течение 24 часов после оплаты покупателем.</p>
              <p className="mt-1">2. Цена не может превышать номинал более чем на 15%.</p>
              <p className="mt-1">3. При нарушении условий продавец несёт ответственность перед платформой.</p>
              <p className="mt-1">4. Комиссия платформы составляет 9% от суммы сделки.</p>
              <p className="mt-1">5. Выплата 85% производится после подтверждения получения, 15% — через 7 дней после мероприятия.</p>
            </div>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={consentSeller}
                onChange={(e) => setConsentSeller(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-neutral-300 accent-primary"
              />
              <span className="text-sm text-neutral-700">
                Я принимаю условия продавца и согласен с правилами платформы
              </span>
            </label>
            {errors.consent && <p className="text-xs text-danger">{errors.consent}</p>}
          </div>
        )}

        <div className="mt-6 flex gap-3">
          {step > 0 && (
            <Button variant="secondary" size="md" className="flex-1" onClick={back}>
              Назад
            </Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button variant="primary" size="md" className="flex-1" onClick={next}>
              Далее
            </Button>
          ) : (
            <Button
              variant="primary"
              size="md"
              className="flex-1"
              loading={submitting}
              onClick={handleSubmit}
            >
              Отправить
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function BecomeSellerPage() {
  return (
    <ProtectedRoute>
      <PageLayout>
        <BecomeSellerContent />
      </PageLayout>
    </ProtectedRoute>
  )
}
