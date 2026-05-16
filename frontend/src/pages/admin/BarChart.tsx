import { DailyMetric } from '@/api/admin'

interface BarChartProps {
  data: DailyMetric[]
  label: string
  color?: string
}

export function BarChart({ data, label, color = '#1E40AF' }: BarChartProps) {
  const max = Math.max(...data.map((d) => d.value), 1)
  const W = 600
  const H = 120
  const PAD = { top: 8, right: 4, bottom: 24, left: 32 }
  const innerW = W - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  const barW = Math.max(4, innerW / data.length - 2)

  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">{label}</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" preserveAspectRatio="none" style={{ height: H }}>
        {/* Y gridlines */}
        {[0, 0.5, 1].map((t) => {
          const y = PAD.top + innerH - t * innerH
          return (
            <g key={t}>
              <line x1={PAD.left} y1={y} x2={W - PAD.right} y2={y} stroke="#e5e7eb" strokeWidth={1} />
              <text x={PAD.left - 4} y={y + 4} textAnchor="end" fontSize={9} fill="#9ca3af">
                {Math.round(max * t)}
              </text>
            </g>
          )
        })}

        {/* Bars */}
        {data.map((d, i) => {
          const x = PAD.left + (innerW / data.length) * i + (innerW / data.length - barW) / 2
          const barH = (d.value / max) * innerH
          const y = PAD.top + innerH - barH
          const shortDate = d.date.slice(5)
          return (
            <g key={i}>
              <rect x={x} y={y} width={barW} height={barH} rx={2} fill={color} opacity={0.85} />
              {i % Math.ceil(data.length / 6) === 0 && (
                <text x={x + barW / 2} y={H - 6} textAnchor="middle" fontSize={8} fill="#9ca3af">
                  {shortDate}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
