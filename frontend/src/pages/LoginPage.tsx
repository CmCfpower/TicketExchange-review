import { useState, FormEvent } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { Ticket } from 'lucide-react'
import { authApi } from '@/api/auth'
import { useAuth } from '@/context/AuthContext'
import { Button, Input, useToast } from '@/components/ui'

type Step = 'phone' | 'otp'

export default function LoginPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const returnUrl = params.get('return_url') ?? '/'
  const { refetch } = useAuth()
  const { toast } = useToast()

  const [step, setStep] = useState<Step>('phone')
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [consent, setConsent] = useState(false)

  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault()
    if (!phone.match(/^\+7\d{10}$/)) {
      toast({ type: 'error', message: 'Введите номер в формате +7XXXXXXXXXX' })
      return
    }
    if (!consent) {
      toast({ type: 'error', message: 'Необходимо принять политику конфиденциальности' })
      return
    }
    setLoading(true)
    try {
      await authApi.sendOtp(phone, consent)
      setStep('otp')
      toast({ type: 'info', message: 'Код отправлен по SMS' })
    } catch {
      toast({ type: 'error', message: 'Не удалось отправить код. Попробуйте позже.' })
    } finally {
      setLoading(false)
    }
  }

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault()
    if (otp.length < 4) {
      toast({ type: 'error', message: 'Введите код из SMS' })
      return
    }
    setLoading(true)
    try {
      await authApi.loginWithPhone(phone, otp)
      refetch()
      navigate(returnUrl, { replace: true })
    } catch {
      toast({ type: 'error', message: 'Неверный код. Попробуйте ещё раз.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Ticket size={24} className="text-primary" />
          </div>
          <h1 className="text-xl font-bold text-neutral-900">Биржа билетов</h1>
          <p className="text-sm text-neutral-500">
            {step === 'phone' ? 'Введите номер телефона' : 'Введите код из SMS'}
          </p>
        </div>

        {step === 'phone' ? (
          <form onSubmit={handleSendOtp} className="flex flex-col gap-4">
            <Input
              label="Телефон"
              type="tel"
              placeholder="+7XXXXXXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoFocus
            />
            <label className="flex cursor-pointer items-start gap-2 text-xs text-neutral-600">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-neutral-300 text-primary"
              />
              <span>
                Я принимаю{' '}
                <Link to="/privacy" target="_blank" className="text-primary hover:underline">
                  политику конфиденциальности
                </Link>{' '}
                и{' '}
                <Link to="/terms" target="_blank" className="text-primary hover:underline">
                  пользовательское соглашение
                </Link>
                , даю согласие на обработку персональных данных
              </span>
            </label>
            <Button type="submit" variant="primary" size="md" loading={loading} className="w-full" disabled={!consent}>
              Получить код
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="flex flex-col gap-4">
            <Input
              label="Код из SMS"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              autoFocus
            />
            <Button type="submit" variant="primary" size="md" loading={loading} className="w-full">
              Войти
            </Button>
            <button
              type="button"
              className="text-sm text-neutral-500 hover:text-primary"
              onClick={() => { setStep('phone'); setOtp('') }}
            >
              Изменить номер
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
