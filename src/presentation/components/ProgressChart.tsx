import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { ExerciseProgressPoint } from '@/presentation/utils/exerciseProgress'

export type ProgressMetric = 'maxWeight' | 'totalVolume' | 'maxDuration'

interface ProgressChartProps {
  data: ExerciseProgressPoint[]
  metric: ProgressMetric
}

const METRIC_CONFIG: Record<ProgressMetric, { label: string; unit: string }> = {
  maxWeight: { label: 'Max Weight', unit: 'kg' },
  totalVolume: { label: 'Total Volume', unit: 'kg' },
  maxDuration: { label: 'Longest Time', unit: 's' },
}

function formatDate(value: string) {
  const d = new Date(value)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function ProgressChart({ data, metric }: ProgressChartProps) {
  const { label, unit } = METRIC_CONFIG[metric]

  return (
    <div className="h-60 w-full" role="img" aria-label={`${label} over time`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="#1f2937" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={formatDate}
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
            labelFormatter={(value) => formatDate(String(value))}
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
