import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { StatusExportSheet } from '../StatusExportSheet'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

const session = (id: string, daysAgo: number): WorkoutSession => {
  const at = new Date(Date.now() - daysAgo * 86_400_000).toISOString()
  return { id, title: `Workout ${id}`, startedAt: at, finishedAt: at, exercises: [] }
}
const props = {
  athleteName: 'Ana', plans: [], routines: [], sessions: [session('a', 2), session('b', 40)], ready: true, onClose: vi.fn(),
}
const writeText = vi.fn()

describe('StatusExportSheet (P43.1)', () => {
  beforeEach(() => {
    writeText.mockReset().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  })

  it('copies the JSON for the chosen period', async () => {
    render(<StatusExportSheet {...props} />)
    expect(screen.getByRole('radio', { name: '12 weeks' })).toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: '4 weeks' }))
    fireEvent.click(screen.getByRole('button', { name: 'Copy for an AI chat' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Copied'))
    const file = JSON.parse(writeText.mock.calls[0]![0] as string)
    expect(file.athlete.name).toBe('Ana')
    expect(file.workouts.map((w: { title: string }) => w.title)).toEqual(['Workout a'])
  })

  it('says so when copying is refused', async () => {
    writeText.mockRejectedValue(new Error('denied'))
    render(<StatusExportSheet {...props} />)
    fireEvent.click(screen.getByRole('button', { name: 'Copy for an AI chat' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Download the file instead'))
  })

  it('downloads a JSON file', async () => {
    const createObjectURL = vi.fn().mockReturnValue('blob:x')
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    render(<StatusExportSheet {...props} />)
    fireEvent.click(screen.getByRole('button', { name: 'Download file' }))
    const blob = createObjectURL.mock.calls[0]![0] as Blob
    expect(blob.type).toContain('application/json')
    expect(JSON.parse(await blob.text()).workouts).toHaveLength(2)
    expect(click).toHaveBeenCalled()
    click.mockRestore()
  })

  it('waits for the data, and offers a retry if it failed', () => {
    const onRetry = vi.fn()
    const { rerender } = render(<StatusExportSheet {...props} ready={false} />)
    expect(screen.getByRole('button', { name: 'Copy for an AI chat' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Download file' })).toBeDisabled()
    rerender(<StatusExportSheet {...props} ready={false} error="Failed" onRetry={onRetry} />)
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalled()
  })
})
