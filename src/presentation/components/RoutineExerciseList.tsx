import { Fragment, useState, type ReactNode } from 'react'
import { isLinkedToNext, supersetSegments } from '@/domain/entities/Superset'
import { SelectedExerciseRow } from './SelectedExerciseRow'
import { SupersetGroup, SupersetLinkButton } from './Superset'
import { useRoutineDraftStore } from '../stores/routineDraftStore'
import { ExerciseReorderList, ReorderHint } from './ExerciseReorderList'
import { useLongPress } from '../hooks/useLongPress'
import { useExerciseName } from '../i18n/useT'

/**
 * The routine draft's exercises, as the athlete and trainer builders show them: each row's
 * targets and cue, supersets bracketed with A1/A2 labels, and a "link" button between every two
 * adjacent exercises (P24.2b). Holding an exercise (or "Reorder") switches to reorder mode (P24.2c).
 */
export function RoutineExerciseList() {
  const nameOf = useExerciseName()
  const exercises = useRoutineDraftStore((s) => s.exercises)
  const updateExerciseSets = useRoutineDraftStore((s) => s.updateExerciseSets)
  const updateExerciseReps = useRoutineDraftStore((s) => s.updateExerciseReps)
  const updateExerciseNotes = useRoutineDraftStore((s) => s.updateExerciseNotes)
  const updateExerciseTarget = useRoutineDraftStore((s) => s.updateExerciseTarget)
  const removeExercise = useRoutineDraftStore((s) => s.removeExercise)
  const toggleSupersetWithNext = useRoutineDraftStore((s) => s.toggleSupersetWithNext)
  const moveExercise = useRoutineDraftStore((s) => s.moveExercise)
  const [reordering, setReordering] = useState(false)
  const longPress = useLongPress(() => setReordering(true))

  const row = (index: number, label?: string) => {
    const ex = exercises[index]!
    return (
      <div {...(exercises.length > 1 ? longPress : {})} className="select-none [-webkit-touch-callout:none] [&_input]:select-text [&_textarea]:select-text">
      <SelectedExerciseRow
        exercise={ex}
        supersetLabel={label}
        onUpdateSets={(sets) => updateExerciseSets(ex.exerciseId, sets)}
        onUpdateReps={(min, max) => updateExerciseReps(ex.exerciseId, min, max)}
        onUpdateNotes={(notes) => updateExerciseNotes(ex.exerciseId, notes)}
        onUpdateTarget={(seconds) => updateExerciseTarget(ex.exerciseId, seconds)}
        onRemove={() => removeExercise(ex.exerciseId)}
      />
      </div>
    )
  }

  const link = (index: number, letter?: string): ReactNode =>
    index < exercises.length - 1 ? (
      <SupersetLinkButton
        linked={isLinkedToNext(exercises, index)}
        letter={letter}
        upperName={nameOf(exercises[index]!)}
        lowerName={nameOf(exercises[index + 1]!)}
        onToggle={() => toggleSupersetWithNext(index)}
      />
    ) : null

  if (reordering && exercises.length > 1) {
    return (
      <ExerciseReorderList
        items={exercises.map((e) => ({ id: e.exerciseId, name: nameOf(e), supersetGroup: e.supersetGroup }))}
        onMove={moveExercise}
        onDone={() => setReordering(false)}
      />
    )
  }

  return (
    <div className="space-y-1">
      {exercises.length > 1 && <ReorderHint onReorder={() => setReordering(true)} />}
      {supersetSegments(exercises).map((segment) =>
        segment.kind === 'single' ? (
          <Fragment key={exercises[segment.index]!.exerciseId}>
            {row(segment.index)}
            {link(segment.index)}
          </Fragment>
        ) : (
          <Fragment key={exercises[segment.indices[0]!]!.exerciseId}>
            <SupersetGroup letter={segment.letter}>
              {segment.indices.map((index, position) => (
                <Fragment key={exercises[index]!.exerciseId}>
                  {row(index, `${segment.letter}${position + 1}`)}
                  {position < segment.indices.length - 1 && link(index, segment.letter)}
                </Fragment>
              ))}
            </SupersetGroup>
            {link(segment.indices.at(-1)!)}
          </Fragment>
        )
      )}
    </div>
  )
}
