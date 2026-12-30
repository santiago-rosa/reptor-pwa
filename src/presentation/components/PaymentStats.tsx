import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { PaymentMonth, PaymentStats } from '@/domain/entities/PaymentStats'
import { useLanguage, useT } from '../i18n/useT'
import { formatDate, formatMoney, formatNumber } from '../i18n/format'
import { parseDay } from '../utils/clientPayments'

interface Props {
  stats: PaymentStats
  currency: string
}

function Tile({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-surface p-4">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 break-words text-lg font-semibold text-fg">{value}</dd>
      {detail && <dd className="mt-0.5 text-xs text-muted">{detail}</dd>}
    </div>
  )
}

/** This month at a glance (P42.6) */
export function PaymentStatTiles({ stats, currency }: Props) {
  const t = useT()
  const language = useLanguage()
  const money = (amount: number) => formatMoney(amount, currency, language)
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Tile label={t.paymentStats.collected} value={money(stats.collected)} detail={t.paymentStats.dueThisMonth(money(stats.dueThisMonth))} />
      <Tile label={t.paymentStats.overdue} value={money(stats.overdueOwed)} detail={t.payments.groupCount(stats.overdueClients)} />
      <Tile
        label={t.paymentStats.expectedMonthly}
        value={money(stats.expectedMonthly)}
        detail={
          stats.averageFee === null
            ? t.paymentStats.paying(0)
            : `${t.paymentStats.paying(stats.payingClients)} · ${t.paymentStats.average(money(Math.round(stats.averageFee)))}`
        }
      />
      <Tile
        label={t.paymentStats.onTime}
        value={stats.onTimeRate === null ? '—' : formatNumber(stats.onTimeRate, language, { style: 'percent', maximumFractionDigits: 0 })}
        detail={stats.onTimeRate === null ? t.paymentStats.onTimeNone : t.paymentStats.lastMonths(stats.months.length)}
      />
    </dl>
  )
}

/** Income per month as bars, and the same months as a table with new and lost clients (P42.6) */
export function PaymentHistory({ stats, currency }: Props) {
  const t = useT()
  const language = useLanguage()
  const money = (amount: number) => formatMoney(amount, currency, language)
  const tick = (month: string) => formatDate(parseDay(month), language, { month: 'short' })
  const long = (month: string) => formatDate(parseDay(month), language, { month: 'long', year: 'numeric' })
  const short = (month: string) => formatDate(parseDay(month), language, { month: 'short', year: 'numeric' })
  const compact = (value: number) => formatNumber(value, language, { notation: 'compact', maximumFractionDigits: 1 })
  const cell = 'py-2 text-right tabular-nums'

  return (
    <section aria-labelledby="payment-history-title" className="space-y-4 rounded-2xl border border-line bg-surface p-4">
      <h2 id="payment-history-title" className="text-sm font-semibold text-fg">
        {t.paymentStats.incomeTitle}
      </h2>
      {stats.months.some((m) => m.income > 0) && (
        <div className="h-52 w-full" role="img" aria-label={t.paymentStats.incomeTitle}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.months} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="rgb(var(--color-line))" vertical={false} />
              <XAxis
                dataKey="month"
                tickFormatter={tick}
                tick={{ fill: 'rgb(var(--color-muted))', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: 'rgb(var(--color-line-strong))' }}
              />
              <YAxis
                tickFormatter={compact}
                tick={{ fill: 'rgb(var(--color-muted))', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={48}
              />
              <Tooltip
                isAnimationActive={false}
                cursor={{ fill: 'rgb(var(--color-tint) / 0.06)', stroke: 'none' }}
                contentStyle={{
                  backgroundColor: 'rgb(var(--color-surface))',
                  border: '1px solid rgb(var(--color-line-strong))',
                  borderRadius: 12,
                  fontSize: 12,
                }}
                labelStyle={{ color: 'rgb(var(--color-muted))' }}
                itemStyle={{ color: 'rgb(var(--color-fg))' }}
                labelFormatter={(value) => long(String(value))}
                formatter={(value) => [money(Number(value)), t.paymentStats.income]}
              />
              <Bar dataKey="income" fill="#3b82f6" maxBarSize={24} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-line text-muted">
            <th scope="col" className="py-2 text-left font-medium">{t.paymentStats.month}</th>
            <th scope="col" className={`${cell} font-medium`}>{t.paymentStats.income}</th>
            <th scope="col" className={`${cell} font-medium`}>{t.paymentStats.newClients}</th>
            <th scope="col" className={`${cell} font-medium`}>{t.paymentStats.lostClients}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {[...stats.months].reverse().map((m: PaymentMonth) => (
            <tr key={m.month} className="text-secondary">
              <th scope="row" className="whitespace-nowrap py-2 text-left font-normal first-letter:uppercase">{short(m.month)}</th>
              <td className={cell}>{money(m.income)}</td>
              <td className={cell}>{m.newClients}</td>
              <td className={cell}>{m.lostClients}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-muted">{t.paymentStats.hint}</p>
    </section>
  )
}
