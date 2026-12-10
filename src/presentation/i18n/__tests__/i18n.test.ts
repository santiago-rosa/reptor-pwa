import { describe, it, expect, beforeEach } from 'vitest'
import { detectLanguage } from '../languages'
import { useLanguageStore, LANGUAGE_KEY, resolveLanguage } from '../languageStore'
import { localizedExerciseName } from '../exerciseName'
import { formatDate, formatNumber } from '../format'
import { en } from '../dictionaries/en'
import { es } from '../dictionaries/es'

describe('detectLanguage (P25.1)', () => {
  it('picks the first supported language, regional variants included', () => {
    expect(detectLanguage(['es-AR', 'en-US'])).toBe('es')
    expect(detectLanguage(['fr-FR', 'ES'])).toBe('es')
    expect(detectLanguage(['en-GB', 'es'])).toBe('en')
  })

  it('falls back to English', () => {
    expect(detectLanguage(['fr', 'de'])).toBe('en')
    expect(detectLanguage([])).toBe('en')
    expect(detectLanguage(undefined)).toBe('en')
  })
})

describe('languageStore (P25.1)', () => {
  beforeEach(() => {
    localStorage.clear()
    useLanguageStore.setState({ chosen: null })
  })

  it('follows the browser until the user chooses', () => {
    expect(useLanguageStore.getState().chosen).toBeNull()
    expect(resolveLanguage(null)).toBe('en') // jsdom reports en-US
    expect(resolveLanguage('es')).toBe('es')
  })

  it('saves the choice on this device and restores it after a reload', async () => {
    useLanguageStore.getState().setLanguage('es')
    const saved = localStorage.getItem(LANGUAGE_KEY) ?? '{}'
    expect(JSON.parse(saved).state).toEqual({ chosen: 'es' })

    // A reload: fresh in-memory state, the saved value read back
    useLanguageStore.setState({ chosen: null })
    localStorage.setItem(LANGUAGE_KEY, saved)
    await useLanguageStore.persist.rehydrate()
    expect(useLanguageStore.getState().chosen).toBe('es')
  })

  it('ignores an unknown stored value and follows the browser', async () => {
    localStorage.setItem(LANGUAGE_KEY, JSON.stringify({ state: { chosen: 'fr' }, version: 1 }))
    await useLanguageStore.persist.rehydrate()
    expect(useLanguageStore.getState().chosen).toBeNull()
  })
})

describe('localizedExerciseName (P25.1)', () => {
  const bench = { name: 'Flat Barbell Bench Press', nameEs: 'Press de banca plano con barra' }

  it('shows the Spanish name in Spanish and the main name otherwise', () => {
    expect(localizedExerciseName(bench, 'es')).toBe('Press de banca plano con barra')
    expect(localizedExerciseName(bench, 'en')).toBe('Flat Barbell Bench Press')
  })

  it('falls back to the main name when there is no Spanish one (custom or cached exercises)', () => {
    expect(localizedExerciseName({ name: 'Landmine Press' }, 'es')).toBe('Landmine Press')
    expect(localizedExerciseName({ name: 'Landmine Press', nameEs: '  ' }, 'es')).toBe('Landmine Press')
    expect(localizedExerciseName({}, 'es')).toBeUndefined()
  })
})

describe('locale formatting (P25.1)', () => {
  it('formats numbers per language', () => {
    expect(formatNumber(12500.5, 'en')).toBe('12,500.5')
    expect(formatNumber(12500.5, 'es')).toBe('12.500,5')
  })

  it('formats dates per language', () => {
    const date = new Date(2026, 11, 10)
    expect(formatDate(date, 'en')).toBe('Dec 10, 2026')
    expect(formatDate(date, 'es')).toMatch(/^10 dic\.? 2026$/)
  })
})

describe('dictionaries (P25.1)', () => {
  const leaves = (obj: object, prefix = ''): [string, unknown][] =>
    Object.entries(obj).flatMap(([k, v]) =>
      v && typeof v === 'object' ? leaves(v, `${prefix}${k}.`) : [[`${prefix}${k}`, v] as [string, unknown]]
    )

  it('Spanish has every English key, and no empty text', () => {
    expect(leaves(es).map(([k]) => k)).toEqual(leaves(en).map(([k]) => k))
    for (const [key, value] of leaves(es)) {
      if (typeof value === 'string') expect(value.trim(), key).not.toBe('')
    }
  })
})
