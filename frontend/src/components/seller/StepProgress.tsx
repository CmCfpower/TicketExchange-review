import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

interface StepProgressProps {
  steps: string[]
  current: number   // 0-based
}

export function StepProgress({ steps, current }: StepProgressProps) {
  return (
    <div className="flex items-center gap-0">
      {steps.map((label, i) => {
        const done = i < current
        const active = i === current
        const isLast = i === steps.length - 1

        return (
          <div key={i} className="flex flex-1 items-center">
            <div className="flex flex-col items-center gap-1">
              <div className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-colors',
                done   ? 'bg-success text-white'
                : active ? 'bg-primary text-white ring-4 ring-primary/20'
                :          'bg-neutral-200 text-neutral-500',
              )}>
                {done ? <Check size={14} /> : i + 1}
              </div>
              <span className={cn(
                'hidden text-[10px] font-medium sm:block whitespace-nowrap',
                active ? 'text-primary' : done ? 'text-success' : 'text-neutral-400',
              )}>
                {label}
              </span>
            </div>
            {!isLast && (
              <div className={cn(
                'mx-1 mb-4 h-px flex-1 transition-colors',
                done ? 'bg-success' : 'bg-neutral-200',
              )} />
            )}
          </div>
        )
      })}
    </div>
  )
}
