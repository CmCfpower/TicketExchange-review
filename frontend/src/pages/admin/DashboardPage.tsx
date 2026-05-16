import { useEffect, useState } from 'react'
import { Tag, ArrowLeftRight, Scale, Banknote } from 'lucide-react'
import { adminApi, AdminStats, DailyMetric } from '@/api/admin'
import { AdminLayout } from './AdminLayout'
import { AdminRoute } from './AdminRoute'
import { BarChart } from './BarChart'
import { cn, formatPrice } from '@/lib/utils'

interface StatCardProps {
  label: string
  value: string | number
  icon: React.ReactNode
  danger?: boolean
}

function StatCard({ label, value, icon, danger }: StatCardProps) {
  return (
    <div className={cn(
      'flex items-center gap-4 rounded-xl border bg-white p-4',
      danger ? 'border-danger/30' : 'border-neutral-200',
    )}>
      <div className={cn(
        'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
        danger ? 'bg-danger/10' : 'bg-primary/10',
      )}>
        <span className={danger ? 'text-danger' : 'text-primary'}>{icon}</span>
      </div>
      <div>
        <p className="text-xs text-neutral-500">{label}</p>
        <p className={cn('text-2xl font-bold', danger && Number(value) > 0 ? 'text-danger' : 'text-neutral-900')}>
          {value}
        </p>
      </div>
    </div>
  )
}

function DashboardContent() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [txChart, setTxChart] = useState<DailyMetric[]>([])
  const [disputeChart, setDisputeChart] = useState<DailyMetric[]>([])
  const [loading, setLoading] = useState(true)
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null)

  useEffect(() => {
    let mounted = true

    const loadDashboard = () => {
      return Promise.all([adminApi.getStats(), adminApi.getChartData()])
      .then(([s, c]) => {
        if (!mounted) return
        setStats(s)
        setTxChart(c.transactions)
        setDisputeChart(c.disputes)
        setLastUpdatedAt(new Date())
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    }

    loadDashboard()
    const interval = setInterval(loadDashboard, 60 * 1000)
    return () => {
      mounted = false
      clearInterval(interval)
    }
  }, [])

  if (loading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (!stats) return null

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold text-neutral-900">Дашборд</h1>
        {lastUpdatedAt && (
          <p className="text-xs text-neutral-500">
            Обновлено: {lastUpdatedAt.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Активных объявлений" value={stats.activeListings} icon={<Tag size={18} />} />
        <StatCard
          label="Транзакций сегодня / 7 дней"
          value={`${stats.transactionsToday} / ${stats.transactionsWeek}`}
          icon={<ArrowLeftRight size={18} />}
        />
        <StatCard
          label="Открытых споров"
          value={stats.openDisputes}
          icon={<Scale size={18} />}
          danger={stats.openDisputes > 0}
        />
        <StatCard
          label="Выручка за месяц"
          value={formatPrice(stats.monthRevenue)}
          icon={<Banknote size={18} />}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <BarChart data={txChart} label="Транзакции по дням (30 дней)" color="#1E40AF" />
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <BarChart data={disputeChart} label="Споры по дням (30 дней)" color="#DC2626" />
        </div>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  return (
    <AdminRoute>
      <AdminLayout>
        <DashboardContent />
      </AdminLayout>
    </AdminRoute>
  )
}
