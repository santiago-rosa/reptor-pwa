import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, renderHook, act, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { BottomNav } from '../components/BottomNav'
import { SessionDetailView } from '../components/SessionDetailView'
import { RoutineCard } from '../components/RoutineCard'
import { ExerciseListItem } from '../components/ExerciseListItem'
import { useAuthStore } from '../stores/authStore'
import { useProfileStore } from '../stores/profileStore'
import { useTrainerConnectionsStore } from '../stores/trainerConnectionsStore'
import { useLanguageStore, LANGUAGE_KEY } from '../i18n/languageStore'
import { useDocumentLanguage } from '../i18n/useT'
import { getLoggedExercises } from '../utils/exerciseProgress'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'
import type { Routine } from '@/domain/entities/Routine'

const BENCH = { exerciseId: 'ex-bench', exerciseName: 'Flat Barbell Bench Press', exerciseNameEs: 'Press de banca plano con barra' }
const CUSTOM = { exerciseId: 'ex-custom', exerciseName: 'Landmine Press' }

const session: WorkoutSession = {
  id: 's-1',
  title: 'Push',
  startedAt: '2026-12-01T10:00:00Z',
  finishedAt: '2026-12-01T11:00:00Z',
  exercises: [
    { id: 'se-1', ...BENCH, orderIndex: 0, sets: [{ id: 'a', setNumber: 1, weightKg: 80, reps: 5, isCompleted: true }] },
    { id: 'se-2', ...CUSTOM, orderIndex: 1, sets: [{ id: 'b', setNumber: 1, weightKg: 30, reps: 10, isCompleted: true }] },
  ],
}

const toSpanish = () => act(() => useLanguageStore.getState().setLanguage('es'))

describe('language switch (P25.1)', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: { id: 'u-1', email: 'me@example.com' }, loading: false })
    useProfileStore.setState({ profile: { id: 'u-1', email: 'me@example.com', fullName: 'Sam', isTrainer: false }, hasFetched: true, error: null })
    useTrainerConnectionsStore.setState({ trainers: [], pendingInvites: [], fetchConnections: vi.fn().mockResolvedValue(undefined) })
  })

  it('switching to Español in the profile menu turns the nav and the menu Spanish, and saves the choice', () => {
    render(
      <MemoryRouter initialEntries={['/routines']}>
        <BottomNav />
      </MemoryRouter>
    )
    expect(screen.getByRole('link', { name: /routines/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /profile/i }))
    const english = screen.getByRole('radio', { name: 'English' })
    expect(english).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(screen.getByRole('radio', { name: 'Español' }))

    const menu = screen.getByRole('dialog', { name: 'Menú de perfil' })
    expect(within(menu).getByRole('radio', { name: 'Español' })).toHaveAttribute('aria-checked', 'true')
    expect(within(menu).getByText('Idioma')).toBeInTheDocument()
    expect(within(menu).getByRole('button', { name: 'Hacerme entrenador' })).toBeInTheDocument()
    expect(within(menu).getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument()
    for (const label of ['Rutinas', 'Historial', 'Progreso']) {
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument()
    }
    expect(JSON.parse(localStorage.getItem(LANGUAGE_KEY) ?? '{}').state).toEqual({ chosen: 'es' })
  })

  it('keeps <html lang> in step with the language', () => {
    renderHook(() => useDocumentLanguage())
    expect(document.documentElement.lang).toBe('en')
    toSpanish()
    expect(document.documentElement.lang).toBe('es')
  })
})

describe('exercise names follow the language (P25.1)', () => {
  it('a workout shows catalog exercises by their Spanish name; a custom one keeps its own', () => {
    render(<SessionDetailView session={session} />)
    expect(screen.getByRole('heading', { name: 'Flat Barbell Bench Press' })).toBeInTheDocument()
    toSpanish()
    expect(screen.getByRole('heading', { name: 'Press de banca plano con barra' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Landmine Press' })).toBeInTheDocument()
  })

  it('routine cards preview the Spanish names', () => {
    const routine: Routine = {
      id: 'r-1',
      name: 'Push',
      exercises: [
        { ...BENCH, orderIndex: 0, sets: 3, repsMin: 8 },
        { ...CUSTOM, orderIndex: 1, sets: 3, repsMin: 10 },
      ],
    }
    useLanguageStore.getState().setLanguage('es')
    render(<RoutineCard routine={routine} onStart={vi.fn()} onMenuClick={vi.fn()} />)
    expect(screen.getByText('Press de banca plano con barra, Landmine Press')).toBeInTheDocument()
  })

  it('the picker lists the Spanish name first, with the English one underneath', () => {
    useLanguageStore.getState().setLanguage('es')
    render(
      <ExerciseListItem
        exercise={{ id: 'ex-bench', name: BENCH.exerciseName, nameEs: BENCH.exerciseNameEs, muscleGroups: ['chest'], equipment: 'barbell' }}
        isSelected={false}
        isAlreadyAdded={false}
        onToggle={vi.fn()}
      />
    )
    const [primary, secondary] = screen.getAllByText(/press/i)
    expect(primary).toHaveTextContent('Press de banca plano con barra')
    expect(secondary).toHaveTextContent('Flat Barbell Bench Press')
  })

  it('the Progress exercise list names and sorts exercises in the chosen language', () => {
    expect(getLoggedExercises([session]).map((e) => e.name)).toEqual(['Flat Barbell Bench Press', 'Landmine Press'])
    expect(getLoggedExercises([session], 'es').map((e) => e.name)).toEqual(['Landmine Press', 'Press de banca plano con barra'])
  })
})
