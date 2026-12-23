import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, renderHook, act, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { BottomNav } from '../components/BottomNav'
import { ProfilePage } from '../pages/ProfilePage'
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
import { InstallInstructions } from '../components/InstallInstructions'
import { INSTALL_PLATFORMS, CANNOT_INSTALL } from '../utils/installPlatform'
import { DICTIONARIES } from '../i18n/dictionaries'
import { errorText, issueText } from '../i18n/errors'
import { AppError } from '@/domain/errors'
import { ParseWorkoutImportJson } from '@/domain/usecases/ParseWorkoutImportJson'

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
    useProfileStore.setState({ profile: { id: 'u-1', email: 'me@example.com', fullName: 'Sam', isTrainer: false }, hasFetched: true, error: null, fetchCoachAccess: vi.fn().mockResolvedValue(undefined) })
    useTrainerConnectionsStore.setState({ trainers: [], pendingInvites: [], fetchConnections: vi.fn().mockResolvedValue(undefined) })
  })

  it('switching to Español on the Profile page turns the nav and the page Spanish, and saves the choice', () => {
    render(
      <MemoryRouter initialEntries={['/routines']}>
        <Routes>
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={null} />
        </Routes>
        <BottomNav />
      </MemoryRouter>
    )
    expect(screen.getByRole('link', { name: /routines/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: /profile/i }))
    const english = screen.getByRole('radio', { name: 'English' })
    expect(english).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(screen.getByRole('radio', { name: 'Español' }))

    expect(screen.getByRole('heading', { name: 'Perfil' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Español' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByText('Idioma')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pedir acceso de entrenador' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument()
    for (const label of ['Rutinas', 'Historial', 'Progreso', 'Perfil']) {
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

describe('every screen reads in Spanish (P25.2)', () => {
  it('a workout detail is labelled in Spanish, with Spanish dates and numbers', () => {
    const heavy: WorkoutSession = {
      ...session,
      exercises: [{ id: 'se-1', ...BENCH, orderIndex: 0, sets: [{ id: 'a', setNumber: 1, weightKg: 12500, reps: 2, isCompleted: true }] }],
    }
    useLanguageStore.getState().setLanguage('es')
    render(<SessionDetailView session={heavy} />)
    for (const label of ['Duración', 'Series totales', 'Volumen', 'Peso', 'Estado', 'Hecha']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0)
    }
    expect(screen.getByText('Ejercicios (1)')).toBeInTheDocument()
    expect(screen.getAllByText('25.000 kg').length).toBeGreaterThan(0)
    expect(screen.getByText(/^(lun|mar|mié|jue|vie|sáb|dom)/i)).toBeInTheDocument()
  })

  it('the picker names muscle groups and equipment in Spanish', () => {
    useLanguageStore.getState().setLanguage('es')
    render(
      <ExerciseListItem
        exercise={{ id: 'ex-1', name: 'Landmine Press', muscleGroups: ['shoulders'], equipment: 'smith_machine', createdBy: 'u-1' }}
        isSelected={false}
        isAlreadyAdded={false}
        onToggle={vi.fn()}
      />
    )
    expect(screen.getByText('Máquina Smith')).toBeInTheDocument()
    expect(screen.getByText('Propio')).toBeInTheDocument()
  })

  it('install steps use the browser’s Spanish labels', () => {
    useLanguageStore.getState().setLanguage('es')
    render(<InstallInstructions platform="ios-safari" />)
    const steps = screen.getByTestId('install-instructions')
    expect(steps).toHaveTextContent('Agregar a pantalla de inicio')
    expect(within(steps).getByText('Compartir').tagName).toBe('STRONG')
  })

  it('every browser has its install steps (or its "can\'t install" note) in both languages (P40.3)', () => {
    for (const lang of ['en', 'es'] as const) {
      const install = DICTIONARIES[lang].install
      for (const platform of INSTALL_PLATFORMS.filter((p) => p !== 'prompt')) {
        if (CANNOT_INSTALL.has(platform)) expect(install.cannotInstall[platform], `${lang} ${platform}`).toBeTruthy()
        else expect(install.steps[platform]?.length, `${lang} ${platform}`).toBeGreaterThanOrEqual(2)
      }
      // The same number of steps in each language, so they read the same
      for (const [platform, steps] of Object.entries(DICTIONARIES.en.install.steps)) {
        expect(install.steps[platform]?.length, `${lang} ${platform}`).toBe(steps.length)
      }
    }
  })
})

describe('errors read in Spanish (P25.2)', () => {
  const es = DICTIONARIES.es
  const en = DICTIONARIES.en

  it('a coded domain error is translated; its English message is unchanged', () => {
    const err = new AppError('exerciseNameTaken', 'You already have an exercise called "Landmine"', { name: 'Landmine' })
    expect(errorText(err, en)).toBe('You already have an exercise called "Landmine"')
    expect(errorText(err, es)).toBe('Ya tienes un ejercicio llamado "Landmine"')
  })

  it('known server and network messages are translated; anything else is wrapped, never bare English', () => {
    expect(errorText(new Error('This athlete is already your client'), es)).toBe('Este atleta ya es tu cliente')
    expect(errorText(new Error('Invalid login credentials'), es)).toBe('Correo o contraseña incorrectos')
    // P33.5: a blocked account signing in, and an admin trying to block an admin
    expect(errorText(new Error('User is banned'), es)).toBe('Esta cuenta está bloqueada. Contacta a Reptor si crees que es un error.')
    expect(errorText(new Error('Failed to block the account: An admin cannot be blocked'), en)).toBe('An admin account cannot be blocked')
    expect(errorText(new TypeError('Failed to fetch'), es)).toBe(es.errors.offline)
    expect(errorText(new Error('Failed to fetch routines: TypeError: Failed to fetch'), es)).toBe(es.errors.offline)
    expect(errorText(new Error('Failed to fetch routines: boom'), en)).toBe('Failed to fetch routines: boom')
    expect(errorText(new Error('boom'), es)).toBe('Algo salió mal. Inténtalo de nuevo. (boom)')
    expect(errorText(null, es)).toBe(es.errors.generic)
  })

  it('import problems are shown in Spanish, with where they are in the JSON', () => {
    const result = new ParseWorkoutImportJson().execute(
      JSON.stringify({ routines: [{ name: 'Piernas', exercises: [{ exerciseName: 'Sentadilla', sets: 0 }] }, { exercises: [] }] }),
      []
    )
    expect(result.issues!.map((issue) => issueText(issue, en))).toEqual(result.errors)
    expect(result.issues!.map((issue) => issueText(issue, es))).toEqual([
      'Piernas → Ejercicio n.º 1: "sets" debe ser un número entero mayor o igual a 1.',
      'Rutina n.º 2: "name" debe ser un texto no vacío.',
      'Rutina n.º 2: "exercises" debe ser una lista no vacía.',
    ])
    expect(issueText({ code: 'importChooseOne', params: { name: 'Ranita' }, message: '' }, es)).toBe('Elige qué hacer con "Ranita".')
  })
})
