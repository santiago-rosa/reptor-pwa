import { useId, useMemo, useState } from 'react'
import { EQUIPMENT_OPTIONS, MUSCLE_GROUP_OPTIONS, type Exercise } from '@/domain/entities/Exercise'
import {
  customExerciseName,
  isDecisionReady,
  type ExerciseDecision,
  type ImportReviewItem,
} from '@/domain/usecases/CompleteRoutineImport'
import { useExerciseName, useT } from '../i18n/useT'
import { issueText } from '../i18n/errors'

interface ImportExerciseReviewProps {
  items: ImportReviewItem[]
  decisions: Record<string, ExerciseDecision | null>
  onChange: (key: string, decision: ExerciseDecision) => void
  /** The exercises this import may use, to map an item to */
  exercises: Exercise[]
  /** False when the screen can't create exercises: then only "use existing" and "skip" */
  canCreate: boolean
}

const fieldClass =
  'w-full rounded-lg border border-gray-800 bg-gray-950 px-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none'

const SEARCH_LIMIT = 6

function fold(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Pick a listed exercise: the suggestions first, or a search over the whole list */
function ExerciseSearch({
  item,
  exercises,
  selectedId,
  onSelect,
}: {
  item: ImportReviewItem
  exercises: Exercise[]
  selectedId: string | null
  onSelect: (exercise: Exercise) => void
}) {
  const t = useT()
  const nameOf = useExerciseName()
  const [query, setQuery] = useState('')
  const results = useMemo(() => {
    const q = fold(query.trim())
    if (!q) return item.suggestions
    return exercises
      .filter((ex) => fold(ex.name).includes(q) || (ex.nameEs ? fold(ex.nameEs).includes(q) : false))
      .slice(0, SEARCH_LIMIT)
  }, [query, exercises, item.suggestions])

  return (
    <div className="space-y-1.5">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t.importReview.search}
        aria-label={t.importReview.searchFor(item.requestedName)}
        className={fieldClass}
      />
      {results.length === 0 ? (
        <p className="text-[11px] text-gray-500">{query.trim() ? t.importReview.noMatch : t.importReview.noClose}</p>
      ) : (
        <ul className="space-y-1">
          {results.map((ex) => (
            <li key={ex.id}>
              <button
                type="button"
                onClick={() => onSelect(ex)}
                aria-pressed={selectedId === ex.id}
                className={`w-full rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                  selectedId === ex.id
                    ? 'border-blue-500 bg-blue-950/50 text-white'
                    : 'border-gray-800 bg-gray-950 text-gray-200 hover:bg-gray-800'
                }`}
              >
                {nameOf(ex)}
                {ex.createdBy && <span className="ml-1.5 text-[10px] text-purple-300">{t.importReview.custom}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ReviewRow({
  item,
  decision,
  onChange,
  exercises,
  canCreate,
}: {
  item: ImportReviewItem
  decision: ExerciseDecision | null
  onChange: (decision: ExerciseDecision) => void
  exercises: Exercise[]
  canCreate: boolean
}) {
  const t = useT()
  const fieldId = useId()
  const keptFuzzy =
    item.fuzzyMatch !== null && decision?.action === 'map' && decision.exerciseId === item.fuzzyMatch.id
  const [expanded, setExpanded] = useState(!item.fuzzyMatch)

  const createDecision: ExerciseDecision =
    decision?.action === 'create'
      ? decision
      : {
          action: 'create',
          name: customExerciseName(item.requestedName),
          muscleGroup: item.custom?.muscleGroup ?? '',
          equipment: item.custom?.equipment ?? '',
        }

  if (keptFuzzy && !expanded) {
    return (
      <li className="flex items-center justify-between gap-2 py-2 text-xs">
        <p className="min-w-0 text-gray-300">
          <span className="text-gray-400">"{item.requestedName}"</span> → <span className="font-medium text-white">{item.fuzzyMatch!.name}</span>
        </p>
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-label={t.importReview.changeMatch(item.requestedName)}
          className="shrink-0 rounded-lg border border-gray-700 bg-gray-800 px-2 py-1 text-[11px] font-medium text-gray-200 hover:bg-gray-700"
        >
          {t.importReview.change}
        </button>
      </li>
    )
  }

  const actions: { action: ExerciseDecision['action']; label: string }[] = [
    { action: 'map', label: t.importReview.useExisting },
    ...(canCreate ? [{ action: 'create' as const, label: t.importReview.create }] : []),
    { action: 'skip', label: t.importReview.skip },
  ]
  const choose = (action: ExerciseDecision['action']) => {
    if (action === 'skip') onChange({ action: 'skip' })
    else if (action === 'create') onChange(createDecision)
    else if (decision?.action !== 'map') {
      const first = item.fuzzyMatch ?? item.suggestions[0]
      onChange({ action: 'map', exerciseId: first?.id ?? '', exerciseName: first?.name ?? '' })
    }
  }

  return (
    <li className="space-y-2 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-xs font-medium text-white">{item.requestedName}</p>
        <span className={`shrink-0 text-[10px] ${isDecisionReady(decision) ? 'text-emerald-300' : 'text-amber-300'}`}>
          {isDecisionReady(decision) ? t.importReview.ready : t.importReview.needsChoice}
          {item.uses > 1 && t.importReview.usedTimes(item.uses)}
        </span>
      </div>
      {item.fuzzyMatch && <p className="text-[11px] text-gray-500">{t.importReview.closest(item.fuzzyMatch.name)}</p>}
      {item.custom && item.custom.problems.length > 0 && (
        <p className="text-[11px] text-amber-300">
          {t.importReview.aiProblem(
            (item.custom.problemIssues ?? []).map((issue) => issueText(issue, t)).join(', ') || item.custom.problems.join(', ')
          )}
        </p>
      )}

      <div role="group" aria-label={t.importReview.whatToDo(item.requestedName)} className="flex gap-1.5">
        {actions.map(({ action, label }) => (
          <button
            key={action}
            type="button"
            onClick={() => choose(action)}
            aria-pressed={decision?.action === action}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
              decision?.action === action ? 'bg-blue-600 text-white' : 'border border-gray-700 bg-gray-800 text-gray-300 hover:bg-gray-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {decision?.action === 'map' && (
        <ExerciseSearch
          item={item}
          exercises={exercises}
          selectedId={decision.exerciseId || null}
          onSelect={(ex) => onChange({ action: 'map', exerciseId: ex.id, exerciseName: ex.name })}
        />
      )}

      {decision?.action === 'create' && (
        <div className="space-y-1.5">
          <label htmlFor={`${fieldId}-name`} className="sr-only">
            {t.importReview.nameFor(item.requestedName)}
          </label>
          <input
            id={`${fieldId}-name`}
            value={decision.name}
            onChange={(e) => onChange({ ...decision, name: e.target.value })}
            className={fieldClass}
          />
          <div className="grid grid-cols-2 gap-1.5">
            <select
              aria-label={t.importReview.muscleFor(item.requestedName)}
              value={decision.muscleGroup}
              onChange={(e) => onChange({ ...decision, muscleGroup: e.target.value })}
              className={fieldClass}
            >
              <option value="">{t.importReview.muscleChoose}</option>
              {MUSCLE_GROUP_OPTIONS.map((g) => (
                <option key={g.value} value={g.value}>
                  {t.muscleGroups[g.value] ?? g.label}
                </option>
              ))}
            </select>
            <select
              aria-label={t.importReview.equipmentFor(item.requestedName)}
              value={decision.equipment}
              onChange={(e) => onChange({ ...decision, equipment: e.target.value })}
              className={fieldClass}
            >
              <option value="">{t.importReview.equipmentChoose}</option>
              {EQUIPMENT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {t.equipment[o.value] ?? o.label}
                </option>
              ))}
            </select>
          </div>
          <p className="text-[11px] text-gray-500">{t.importReview.savedAsOwn}</p>
        </div>
      )}

      {decision?.action === 'skip' && <p className="text-[11px] text-gray-500">{t.importReview.leftOut}</p>}
    </li>
  )
}

/** The import's fuzzy matches and unknown exercises, each mapped, created or skipped (P27.2) */
export function ImportExerciseReview({ items, decisions, onChange, exercises, canCreate }: ImportExerciseReviewProps) {
  const t = useT()
  if (items.length === 0) return null
  const open = items.filter((item) => !isDecisionReady(decisions[item.key])).length
  return (
    <section aria-label={t.importReview.section} className="rounded-xl border border-amber-900/50 bg-amber-950/20 p-3">
      <p className="text-xs font-semibold text-amber-200">
        {t.importReview.title(items.length)}
        {open > 0 && <span className="font-normal text-amber-300">{t.importReview.needChoice(open)}</span>}
      </p>
      <p className="text-[11px] text-gray-400">{t.importReview.help}</p>
      <ul className="divide-y divide-gray-800/80">
        {items.map((item) => (
          <ReviewRow
            key={item.key}
            item={item}
            decision={decisions[item.key] ?? null}
            onChange={(d) => onChange(item.key, d)}
            exercises={exercises}
            canCreate={canCreate}
          />
        ))}
      </ul>
    </section>
  )
}
