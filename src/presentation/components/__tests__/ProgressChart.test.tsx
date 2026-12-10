import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { ProgressChart } from '../ProgressChart'
import type { ExerciseProgressPoint } from '@/presentation/utils/exerciseProgress'

describe('ProgressChart', () => {
  const data: ExerciseProgressPoint[] = [
    { date: '2026-11-10T10:00:00Z', maxWeight: 75, totalVolume: 1130, maxDuration: 0 },
    { date: '2026-11-18T10:00:00Z', maxWeight: 85, totalVolume: 850, maxDuration: 0 },
  ]

  it('renders an accessible chart region labeled with the selected metric', () => {
    const { getByRole } = render(<ProgressChart data={data} metric="maxWeight" />)
    expect(getByRole('img', { name: 'Max Weight over time' })).toBeInTheDocument()
  })

  it('labels the chart region differently for the total volume metric', () => {
    const { getByRole } = render(<ProgressChart data={data} metric="totalVolume" />)
    expect(getByRole('img', { name: 'Total Volume over time' })).toBeInTheDocument()
  })
})
