import type { Exercise } from '@/domain/entities/Exercise'
import { TEMPLATE_DRAFT_SCOPE } from './templates'

/**
 * Whose routine is being built: the user's own (also workouts), a client's (trainer builder),
 * or the trainer's templates. Same values as routineDraftStore's scope.
 */
export type PickScope = { kind: 'own' } | { kind: 'client'; clientId: string } | { kind: 'templates' }

/** Maps a routine draft scope (null, a client id or 'templates') to a PickScope. */
export function pickScopeFromDraft(scope: string | null): PickScope {
  if (scope === null) return { kind: 'own' }
  if (scope === TEMPLATE_DRAFT_SCOPE) return { kind: 'templates' }
  return { kind: 'client', clientId: scope }
}

/**
 * The exercises the picker and the AI import may offer (P23.2, ADR 30): the catalog, the user's
 * own custom exercises, and, when building for a client, that client's. Archived ones are hidden.
 * Exercises the user can only read (a coach's, a co-coach's, one from an old routine) are left
 * out, so nothing offered can be refused by the database's reference rule, and coaches with many
 * clients don't get every client's exercises in their own picker.
 */
export function pickableExercises(exercises: Exercise[], userId: string | null | undefined, scope: PickScope): Exercise[] {
  return exercises.filter((ex) => {
    if (!ex.createdBy) return true
    if (ex.archivedAt) return false
    if (ex.createdBy === userId) return true
    return scope.kind === 'client' && ex.createdBy === scope.clientId
  })
}
