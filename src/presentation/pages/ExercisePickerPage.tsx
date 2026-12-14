import { useState, useMemo, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { Exercise } from '@/domain/entities/Exercise'
import { useExerciseStore } from '@/presentation/stores/exerciseStore'
import { useRoutineDraftStore } from '@/presentation/stores/routineDraftStore'
import { useWorkoutSessionStore } from '@/presentation/stores/workoutSessionStore'
import { useAuthStore } from '@/presentation/stores/authStore'
import { ExerciseListItem } from '@/presentation/components/ExerciseListItem'
import { CreateExerciseModal } from '@/presentation/components/CreateExerciseModal'
import { normalizeSearchText, searchByName } from '@/presentation/utils/exerciseSearch'
import { useLanguage } from '@/presentation/i18n/useT'
import { localizedExerciseName } from '@/presentation/i18n/exerciseName'
import { LOCALE_TAG } from '@/presentation/i18n/languages'
import { pickableExercises, pickScopeFromDraft, type PickScope } from '@/presentation/utils/pickableExercises'
import { useErrorText, useExerciseName, useT } from '../i18n/useT'

export function ExercisePickerPage() {
  const t = useT()
  const errorOf = useErrorText()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const mode = searchParams.get('mode') === 'session' ? 'session' : 'routine'
  // Replacing one exercise of the live workout (P29.1): pick exactly one
  const replaceId = mode === 'session' ? searchParams.get('replace') : null
  const nameOf = useExerciseName()

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [creating, setCreating] = useState(false)

  const allExercises = useExerciseStore((s) => s.exercises)
  const loading = useExerciseStore((s) => s.loading)
  const error = useExerciseStore((s) => s.error)
  const revalidate = useExerciseStore((s) => s.revalidate)
  const createExercise = useExerciseStore((s) => s.createExercise)
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const draftScope = useRoutineDraftStore((s) => s.scope)
  const language = useLanguage()

  useEffect(() => {
    void revalidate()
  }, [revalidate])

  // Workouts are always the user's own; routines follow the builder's scope (P23.2)
  const pickScope = useMemo<PickScope>(
    () => (mode === 'session' ? { kind: 'own' } : pickScopeFromDraft(draftScope)),
    [mode, draftScope]
  )
  const exercises = useMemo(() => pickableExercises(allExercises, userId, pickScope), [allExercises, userId, pickScope])

  // Subscribed states from stores
  const routineDraftExercises = useRoutineDraftStore((s) => s.exercises)
  const addRoutineExercises = useRoutineDraftStore((s) => s.addExercises)

  const activeSession = useWorkoutSessionStore((s) => s.activeSession)
  const addSessionExercise = useWorkoutSessionStore((s) => s.addExercise)
  const replaceSessionExercise = useWorkoutSessionStore((s) => s.replaceExercise)
  const replaceTarget = replaceId ? activeSession?.exercises.find((e) => e.exerciseId === replaceId) : undefined

  const alreadyAddedIds = useMemo(() => {
    if (mode === 'session') {
      return new Set(activeSession?.exercises.map((e) => e.exerciseId) ?? [])
    }
    return new Set(routineDraftExercises.map((e) => e.exerciseId))
  }, [mode, activeSession, routineDraftExercises])

  const isSearching = normalizeSearchText(searchQuery) !== ''

  // Words in any order, EN or ES, accent-insensitive; best matches first (P21.5)
  const filteredExercises = useMemo(
    () => searchByName(exercises, searchQuery, (ex) => [ex.name, ex.nameEn, ex.nameEs]),
    [exercises, searchQuery]
  )

  const groupedExercises = useMemo(() => {
    const groups: Record<string, Exercise[]> = {}
    for (const ex of filteredExercises) {
      // Grouped by the slug the catalog stores first, named in the current language (P25.2)
      const slug = ex.muscleGroups?.find((g) => !g.includes(' / ')) ?? 'other'
      const formattedGroup =
        t.muscleGroups[slug] ?? slug.charAt(0).toUpperCase() + slug.slice(1).replace(/_/g, ' ')
      if (!groups[formattedGroup]) {
        groups[formattedGroup] = []
      }
      groups[formattedGroup].push(ex)
    }
    // Alphabetical by the name shown in the current language (P25.1)
    const shown = (ex: Exercise) => localizedExerciseName(ex, language) ?? ex.name
    for (const list of Object.values(groups)) {
      list.sort((a, b) => shown(a).localeCompare(shown(b), LOCALE_TAG[language]))
    }
    return groups
  }, [filteredExercises, language, t])

  const handleToggle = (id: string) => {
    if (replaceId) {
      setSelectedIds((prev) => (prev.has(id) ? new Set() : new Set([id])))
      return
    }
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const handleAddSelected = () => {
    const selectedList = exercises.filter((ex) => selectedIds.has(ex.id))
    if (selectedList.length === 0) return

    if (replaceId) {
      const ex = selectedList[0]!
      if (replaceTarget) replaceSessionExercise(replaceTarget.exerciseId, { id: ex.id, name: ex.name, nameEs: ex.nameEs })
    } else if (mode === 'session') {
      selectedList.forEach((ex) => {
        addSessionExercise({ id: ex.id, name: ex.name, nameEs: ex.nameEs })
      })
    } else {
      addRoutineExercises(
        selectedList.map((ex) => ({ id: ex.id, name: ex.name, nameEs: ex.nameEs }))
      )
    }
    navigate(-1)
  }

  const handleCreated = (exercise: Exercise) => {
    setCreating(false)
    setSearchQuery(exercise.name)
    setSelectedIds((prev) => (replaceId ? new Set([exercise.id]) : new Set(prev).add(exercise.id)))
  }

  const createButton = (
    <button
      type="button"
      onClick={() => setCreating(true)}
      className="w-full flex items-center justify-center gap-2 p-3.5 rounded-xl border border-dashed border-gray-700 text-sm font-medium text-blue-400 hover:border-blue-600 hover:text-blue-300 transition-colors"
    >
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
      </svg>
      {searchQuery.trim() ? t.picker.createNamed(searchQuery.trim()) : t.picker.createExercise}
    </button>
  )

  const renderItem = (exercise: Exercise) => (
    <ExerciseListItem
      key={exercise.id}
      exercise={exercise}
      isSelected={selectedIds.has(exercise.id)}
      isAlreadyAdded={alreadyAddedIds.has(exercise.id)}
      onToggle={() => handleToggle(exercise.id)}
    />
  )

  const selectedCount = selectedIds.size
  const selectedForReplace = replaceId ? exercises.find((ex) => selectedIds.has(ex.id)) : undefined
  const buttonText = replaceId
    ? selectedForReplace
      ? t.picker.replaceWith(localizedExerciseName(selectedForReplace, language) ?? selectedForReplace.name)
      : t.picker.chooseReplacement
    : t.picker.addSelected(selectedCount)

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col">
      {/* Sticky Header */}
      <header className="sticky top-0 z-10 bg-gray-950/95 backdrop-blur border-b border-gray-800 px-4 py-3">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label={t.common.back}
            className="p-1 -ml-1 text-gray-400 hover:text-white rounded-lg transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h1 className="min-w-0 truncate px-2 text-lg font-bold text-white">
            {replaceTarget ? t.picker.replaceTitle(nameOf(replaceTarget)) : t.picker.title}
          </h1>
          <div className="w-6" /> {/* spacer */}
        </div>

        {/* Search Bar */}
        <div className="max-w-md mx-auto mt-2 relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.picker.search}
            className="w-full bg-gray-900 border border-gray-800 rounded-xl pl-10 pr-9 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
          />
          <svg
            className="w-5 h-5 absolute left-3 top-2.5 text-gray-500 pointer-events-none"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          {searchQuery && (
            <button
              type="button"
              aria-label={t.picker.clearSearch}
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-2.5 text-gray-400 hover:text-white"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-md w-full mx-auto px-4 py-4 pb-28">
        {loading && exercises.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-gray-500">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-sm">{t.picker.loading}</p>
          </div>
        ) : error ? (
          <div className="p-4 bg-red-950/40 border border-red-800 rounded-xl text-red-300 text-sm">
            {errorOf(error)}
          </div>
        ) : filteredExercises.length === 0 ? (
          <div className="text-center py-12 space-y-4">
            <div>
              <p className="text-gray-400 text-sm">{t.picker.noneFound}</p>
              {searchQuery && (
                <p className="text-xs text-gray-600 mt-1">{t.picker.tryAnother}</p>
              )}
            </div>
            {createButton}
          </div>
        ) : isSearching ? (
          // Search results stay one ranked list: grouping by muscle would put loose matches
          // in an earlier group above the exact match in a later one
          <section className="space-y-2" aria-label={t.picker.searchResults}>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400 px-1">
              {t.picker.results(filteredExercises.length)}
            </h2>
            <div className="space-y-2">{filteredExercises.map(renderItem)}</div>
            <div className="pt-2">{createButton}</div>
          </section>
        ) : (
          <div className="space-y-6">
            {Object.entries(groupedExercises).map(([group, groupList]) => (
              <section key={group} className="space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400 px-1">
                  {group}
                </h2>
                <div className="space-y-2">{groupList.map(renderItem)}</div>
              </section>
            ))}
          </div>
        )}
      </main>

      {creating && (
        <CreateExerciseModal
          initialName={searchQuery}
          onCreate={createExercise}
          onCreated={handleCreated}
          onClose={() => setCreating(false)}
        />
      )}

      {/* Floating Bottom Button */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-gray-950/90 backdrop-blur border-t border-gray-800 z-20">
        <div className="max-w-md mx-auto">
          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={handleAddSelected}
            className={`w-full py-3.5 px-4 rounded-xl font-semibold text-center transition-all shadow-lg ${
              selectedCount === 0
                ? 'bg-gray-800 text-gray-500 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-500 text-white cursor-pointer active:scale-[0.99]'
            }`}
          >
            {buttonText}
          </button>
        </div>
      </div>
    </div>
  )
}
