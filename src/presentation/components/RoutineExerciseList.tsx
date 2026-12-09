import { Fragment, type ReactNode } from 'react'
import { isLinkedToNext, supersetSegments } from '@/domain/entities/Superset'
import { SelectedExerciseRow } from './SelectedExerciseRow'
import { SupersetGroup, SupersetLinkButton } from './Superset'
import { useRoutineDraftStore } from '../stores/routineDraftStore'

/**
 * The routine draft's exercises, as the athlete and trainer builders show them: each row's
 * targets and cue, supersets bracketed with A1/A2 labels, and a "link" button between every two
 * adjacent exercises (P24.2b).
 */
export function RoutineExerciseList() {
  const exercises = useRoutineDraftStore((s) => s.exercises)
  const updateExerciseSets = useRoutineDraftStore((s) => s.updateExerciseSets)
  const updateExerciseReps = useRoutineDraftStore((s) => s.updateExerciseReps)
  const updateExerciseNotes = useRoutineDraftStore((s) => s.updateExerciseNotes)
  const removeExercise = useRoutineDraftStore((s) => s.removeExercise)
  const toggleSupersetWithNext = useRoutineDraftStore((s) => s.toggleSupersetWithNext)

  const row = (index: number, label?: string) => {
    const ex = exercises[index]!
    return (
      <SelectedExerciseRow
        exercise={ex}
        supersetLabel={label}
        onUpdateSets={(sets) => updateExerciseSets(ex.exerciseId, sets)}
        onUpdateReps={(min, max) => updateExerciseReps(ex.exerciseId, min, max)}
        onUpdateNotes={(notes) => updateExerciseNotes(ex.exerciseId, notes)}
        onRemove={() => removeExercise(ex.exerciseId)}
      />
    )
  }

  const link = (index: number): ReactNode =>
    index < exercises.length - 1 ? (
      <SupersetLinkButton
        linked={isLinkedToNext(exercises, index)}
        upperName={exercises[index]!.exerciseName}
        lowerName={exercises[index + 1]!.exerciseName}
        onToggle={() => toggleSupersetWithNext(index)}
      />
    ) : null

  return (
    <div className="space-y-1">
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
                  {position < segment.indices.length - 1 && link(index)}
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
