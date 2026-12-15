import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SupersetBadge, SupersetGroup, SupersetLinkButton } from '../Superset'

describe('superset colors on screen (P29.3)', () => {
  it('a superset and its members share a color; another superset has its own; the letter stays', () => {
    render(
      <>
        <SupersetGroup letter="A">
          <SupersetBadge label="A1" />
          <SupersetBadge label="A2" />
        </SupersetGroup>
        <SupersetGroup letter="B">
          <SupersetBadge label="B1" />
        </SupersetGroup>
      </>
    )
    const [a, b] = [screen.getByRole('region', { name: 'Superset A' }), screen.getByRole('region', { name: 'Superset B' })]
    const badges = screen.getAllByTestId('superset-badge')
    expect(badges.map((x) => x.textContent)).toEqual(['A1', 'A2', 'B1'])
    expect(badges.map((x) => x.getAttribute('data-tone'))).toEqual(['0', '0', '1'])
    expect(a).toHaveAttribute('data-tone', '0')
    expect(b).toHaveAttribute('data-tone', '1')
    expect(a.className).not.toBe(b.className)
    expect(a.className).not.toMatch(/purple/)
  })

  it('a linked button takes its superset\'s color', () => {
    render(<SupersetLinkButton linked letter="B" upperName="Row" lowerName="Curl" onToggle={() => {}} />)
    expect(screen.getByRole('button', { pressed: true }).className).toMatch(/fuchsia/)
  })
})
