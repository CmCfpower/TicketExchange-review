import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CountdownTimerProps {
  deadline: Date | string
  onExpire?: () => void
  className?: string
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function remaining(deadline: Date) {
  return Math.max(0, Math.floor((deadline.getTime() - Date.now()) / 1000))
}

export function CountdownTimer({ deadline, onExpire, className }: CountdownTimerProps) {
  const target = new Date(deadline)
  const [secs, setSecs] = useState(() => remaining(target))

  useEffect(() => {
    if (secs === 0) { onExpire?.(); return }
    const id = setInterval(() => {
      setSecs((s) => {
        if (s <= 1) { onExpire?.(); clearInterval(id); return 0 }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(id)
  }, [secs, onExpire])

  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  const s = secs % 60

  const isWarning = secs < 5 * 60  // < 5 минут — красный
  const expired   = secs === 0

  return (
    <span className={cn(
      'inline-flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums',
      expired   ? 'text-neutral-400'
      : isWarning ? 'text-danger'
      :              'text-warning',
      className,
    )}>
      <Clock size={14} className="shrink-0" />
      {expired
        ? 'Истекло'
        : h > 0
        ? `${pad(h)}:${pad(m)}:${pad(s)}`
        : `${pad(m)}:${pad(s)}`}
    </span>
  )
}
