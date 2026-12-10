import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { ExerciseProgressPoint } from '@/presentation/utils/exerciseProgress'
import { useLanguage, useT } from '@/presentation/i18n/useT'
import { formatDate } from '@/presentation/i18n/format'

export type ProgressMetric = 'maxWeight' | 'totalVolume' | 'maxDuration'

interface ProgressChartProps {
  data: ExerciseProgressPoint[]
  metric: ProgressMetric
}

const METRIC_UNITS: Record<ProgressMetric, string> = { maxWeight: 'kg', totalVolume: 'kg', maxDuration: 's' }

export function ProgressChart({ data, metric }: ProgressChartProps) {
  const t = useT()
  const language = useLanguage()
  const label = t.progress.metrics[metric]
  const unit = METRIC_UNITS[metric]
  const formatTick = (value: string) => formatDate(value, language, { month: 'short', day: 'numeric' })

  return (
    <div className="h-60 w-full" role="img" aria-label={t.progress.overTime(label)}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="#1f2937" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={formatTick}
            stroke="#6b7280"
            tick={{ fill: '#9ca3af', fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: '#1f2937' }}
          />
          <YAxis
            stroke="#6b7280"
            tick={{ fill: '#9ca3af', fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={48}
          />
          <Tooltip
            contentStyle={{ backgroundColor: '#111827', border: '1px solid #1f2937', borderRadius: 12 }}
            labelStyle={{ color: '#e5e7eb' }}
            itemStyle={{ color: '#60a5fa' }}
            labelFormatter={(value) => formatTick(String(value))}
            formatter={(value) => [`${value} ${unit}`, label]}
          />
          <Line
            type="monotone"
            dataKey={metric}
            stroke="#3b82f6"
            strokeWidth={2}
            dot={{ r: 3, fill: '#3b82f6' }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
