import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ThemeSwitch } from '../ThemeSwitch'
import { useDisplayPrefsStore } from '../../stores/displayPrefsStore'
import { useLanguageStore } from '../../i18n/languageStore'

describe('ThemeSwitch (P32.2)', () => {
  beforeEach(() => {
    localStorage.clear()
    useDisplayPrefsStore.setState({ theme: 'dark' })
    useLanguageStore.setState({ chosen: 'en' })
  })

  it('offers Dark, Light and System with Dark selected by default', () => {
    render(<ThemeSwitch />)
    const group = screen.getByRole('radiogroup', { name: 'Theme' })
    expect(group).toBeInTheDocument()
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['Dark', 'Light', 'System'])
    expect(screen.getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true')
  })

  it('saves the choice on this device', () => {
    render(<ThemeSwitch />)
    fireEvent.click(screen.getByRole('radio', { name: 'Light' }))
    expect(useDisplayPrefsStore.getState().theme).toBe('light')
    expect(screen.getByRole('radio', { name: 'Light' })).toHaveAttribute('aria-checked', 'true')
    const stored = JSON.parse(localStorage.getItem('reptor:display-prefs') ?? '{}') as { state?: { theme?: string } }
    expect(stored.state?.theme).toBe('light')
  })

  it('is translated to Spanish', () => {
    useLanguageStore.setState({ chosen: 'es' })
    render(<ThemeSwitch />)
    expect(screen.getByRole('radiogroup', { name: 'Tema' })).toBeInTheDocument()
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['Oscuro', 'Claro', 'Sistema'])
  })
})
