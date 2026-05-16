import { useEffect, useState, createContext, useContext, useCallback, ReactNode } from 'react'
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react'
import { cn } from '@/lib/utils'

type ToastType = 'success' | 'error' | 'warning' | 'info'

interface Toast {
  id: string
  type: ToastType
  message: string
}

interface ToastContextValue {
  toast: (input: ToastType | { type: ToastType; message: string }, message?: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const icons: Record<ToastType, ReactNode> = {
  success: <CheckCircle size={18} className="text-success" />,
  error:   <XCircle    size={18} className="text-danger"  />,
  warning: <AlertTriangle size={18} className="text-warning" />,
  info:    <Info       size={18} className="text-primary" />,
}

const backgrounds: Record<ToastType, string> = {
  success: 'border-success/30 bg-success-light',
  error:   'border-danger/30  bg-danger-light',
  warning: 'border-warning/30 bg-warning-light',
  info:    'border-primary/30 bg-primary-light',
}

function ToastItem({ toast, onRemove }: { toast: Toast; onRemove: (id: string) => void }) {
  useEffect(() => {
    const timer = setTimeout(() => onRemove(toast.id), 5000)
    return () => clearTimeout(timer)
  }, [toast.id, onRemove])

  return (
    <div className={cn('flex items-start gap-3 rounded-xl border p-4 shadow-lg', backgrounds[toast.type])}>
      {icons[toast.type]}
      <p className="flex-1 text-sm font-medium text-neutral-800">{toast.message}</p>
      <button onClick={() => onRemove(toast.id)} className="text-neutral-400 hover:text-neutral-600">
        <X size={14} />
      </button>
    </div>
  )
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const remove = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const toast = useCallback((input: ToastType | { type: ToastType; message: string }, message?: string) => {
    const type = typeof input === 'string' ? input : input.type
    const text = typeof input === 'string' ? message ?? '' : input.message
    const id = Math.random().toString(36).slice(2)
    setToasts((t) => [...t, { id, type, message: text }])
  }, [])

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2">
        {toasts.map((t) => <ToastItem key={t.id} toast={t} onRemove={remove} />)}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}
