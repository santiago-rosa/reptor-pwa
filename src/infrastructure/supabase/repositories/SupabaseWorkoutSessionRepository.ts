import type { SupabaseClient } from '@supabase/supabase-js';
import { normalizeFeeling, normalizeFeelingNote, setTypeOf, type WorkoutSession, type SessionExercise, type SessionSet, type SessionReview, type SetType } from '@/domain/entities/WorkoutSession';
import type { IWorkoutSessionRepository } from '@/domain/repositories/IWorkoutSessionRepository';
import type { JoinedWorkoutSessionRow, WorkoutSessionRow } from '../types/WorkoutSessionRow';
import { creatorDisplayName, getCurrentUserId } from '../currentUser';
import type { EditFinishedSessionInput, ReviewSessionInput } from '@/domain/repositories/IWorkoutSessionRepository';
import type { PendingReview } from '@/domain/entities/PendingReview';

export const SESSION_SELECT =
  '*, reviewer:profiles!workout_sessions_reviewed_by_fkey(full_name, email), session_exercises(*, exercises(name, name_es), session_sets(*))';

export class SupabaseWorkoutSessionRepository implements IWorkoutSessionRepository {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  private getUserId(): Promise<string> {
    return getCurrentUserId(this.client);
  }

  async findAll(targetUserId?: string): Promise<WorkoutSession[]> {
    const userId = targetUserId ?? (await this.getUserId());
    const { data, error } = await this.client
      .from('workout_sessions')
      .select(SESSION_SELECT)
      .eq('user_id', userId)
      .order('started_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to fetch workout sessions: ${error.message}`);
    }

    return ((data ?? []) as JoinedWorkoutSessionRow[]).map((row) => this.toDomain(row));
  }

  /** RLS limits it to sessions the coach can read; the use case passes only active clients. */
  async findAwaitingReview(clientIds: string[], since: Date): Promise<PendingReview[]> {
    if (clientIds.length === 0) return [];
    const { data, error } = await this.client
      .from('workout_sessions')
      .select('id, user_id, title, started_at, feeling')
      .in('user_id', clientIds)
      .not('finished_at', 'is', null)
      .is('reviewed_at', null)
      .gte('started_at', since.toISOString())
      .order('started_at', { ascending: false })
      .limit(200);

    if (error) {
      throw new Error(`Failed to fetch workouts awaiting review: ${error.message}`);
    }
    type Row = Pick<WorkoutSessionRow, 'id' | 'user_id' | 'title' | 'started_at' | 'feeling'>;
    return ((data ?? []) as Row[]).map((row) => ({
      sessionId: row.id,
      clientId: row.user_id as string,
      title: row.title ?? null,
      startedAt: row.started_at,
      feeling: normalizeFeeling(row.feeling),
    }));
  }

  async findById(id: string, targetUserId?: string): Promise<WorkoutSession | null> {
    const userId = targetUserId ?? (await this.getUserId());
    const { data, error } = await this.client
      .from('workout_sessions')
      .select(SESSION_SELECT)
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to fetch workout session: ${error.message}`);
    }
    if (!data) return null;
    return this.toDomain(data as JoinedWorkoutSessionRow);
  }

  async save(session: WorkoutSession): Promise<WorkoutSession> {
    const startedAt = typeof session.startedAt === 'string' ? session.startedAt : session.startedAt.toISOString();
    const finishedAt = session.finishedAt
      ? typeof session.finishedAt === 'string'
        ? session.finishedAt
        : session.finishedAt.toISOString()
      : null;

    const userId = await this.getUserId();

    // A re-sync (offline retry, a second device) of a workout that's already saved must never be
    // rolled back: undoing would delete it. Only a brand-new upload is undone on failure. If the
    // check itself fails, assume it exists: keeping a half-written new workout beats losing a saved one.
    const { data: existing, error: existingError } = await this.client
      .from('workout_sessions')
      .select('id')
      .eq('id', session.id)
      .maybeSingle();
    const isNew = !existingError && !existing;
    const rollbackIfNew = async () => {
      if (!isNew) return;
      try {
        // Exercises and sets go with it (on delete cascade)
        await this.client.from('workout_sessions').delete().eq('id', session.id);
      } catch {
        // Best-effort rollback; preserve original error
      }
    };

    const { error: sessionError } = await this.client
      .from('workout_sessions')
      .upsert({
        id: session.id,
        title: session.title,
        routine_id: session.routineId ?? null,
        user_id: userId,
        started_at: startedAt,
        finished_at: finishedAt,
        feeling: normalizeFeeling(session.feeling),
        feeling_note: normalizeFeelingNote(session.feelingNote),
      });

    if (sessionError) {
      throw new Error(`Failed to save workout session: ${sessionError.message}`);
    }

    if (session.exercises.length > 0) {
      const exerciseRows = session.exercises.map((ex, idx) => ({
        id: ex.id ?? crypto.randomUUID(),
        session_id: session.id,
        exercise_id: ex.exerciseId,
        order: ex.orderIndex ?? idx,
        order_index: ex.orderIndex ?? idx,
        superset_group: ex.supersetGroup ?? null,
        notes: ex.athleteNotes ?? null,
      }));
      const { error: exError } = await this.client.from('session_exercises').upsert(exerciseRows);
      if (exError) {
        await rollbackIfNew();
        throw new Error(`Failed to save session exercises: ${exError.message}`);
      }

      const setRows = session.exercises.flatMap((ex, exIdx) => {
        const exerciseId = exerciseRows[exIdx]!.id;
        return ex.sets.map((set) => ({
          id: set.id ?? crypto.randomUUID(),
          session_exercise_id: exerciseId,
          weight_kg: set.weightKg,
          reps: set.reps,
          rpe: set.rpe ?? null,
          set_type: setTypeOf(set),
          duration_seconds: set.durationSeconds ?? null,
          is_completed: set.isCompleted,
          set_number: set.setNumber,
        }));
      });
      if (setRows.length > 0) {
        const { error: setError } = await this.client.from('session_sets').upsert(setRows);
        if (setError) {
          await rollbackIfNew();
          throw new Error(`Failed to save session sets: ${setError.message}`);
        }
      }
    }

    const saved = await this.findById(session.id);
    if (!saved) throw new Error('Failed to retrieve saved workout session');
    return saved;
  }

  async review(input: ReviewSessionInput): Promise<SessionReview> {
    const { data, error } = await this.client.rpc('review_client_session', {
      p_session_id: input.sessionId,
      p_feedback: input.feedback,
      p_reviewed: input.reviewed,
    });
    if (error || !data) {
      throw new Error(error?.message ?? 'Failed to save the review');
    }
    const row = data as WorkoutSessionRow;
    return {
      trainerFeedback: row.trainer_feedback ?? null,
      reviewedAt: row.reviewed_at ?? null,
      reviewedBy: row.reviewed_by ?? null,
    };
  }

  async delete(id: string): Promise<void> {
    // RLS lets only the owner delete; the database cascades to exercises and sets
    const userId = await this.getUserId()
    const { error } = await this.client.from('workout_sessions').delete().eq('id', id).eq('user_id', userId)
    if (error) {
      throw new Error(`Failed to delete workout session: ${error.message}`)
    }
  }

  async editFinished(input: EditFinishedSessionInput): Promise<WorkoutSession> {
    const { error } = await this.client.rpc('edit_finished_session', {
      p_session_id: input.sessionId,
      p_title: input.title,
      p_feeling: input.feeling,
      p_feeling_note: input.feelingNote,
      p_exercises: input.exercises.map((ex) => ({
        id: ex.id,
        notes: ex.athleteNotes,
        sets: ex.sets.map((set) => ({
          id: set.id,
          weight_kg: set.weightKg,
          reps: set.reps,
          rpe: set.rpe ?? null,
          set_type: setTypeOf(set),
          duration_seconds: set.durationSeconds ?? null,
          is_completed: set.isCompleted,
        })),
      })),
    });
    if (error) {
      throw new Error(error.message || 'Failed to save your changes');
    }
    const saved = await this.findById(input.sessionId);
    if (!saved) throw new Error('Failed to retrieve the edited workout');
    return saved;
  }

  private toDomain(row: JoinedWorkoutSessionRow): WorkoutSession {
    const exercises: SessionExercise[] = (row.session_exercises ?? [])
      .slice()
      .sort((a, b) => a.order_index - b.order_index)
      .map((se) => {
        const sets: SessionSet[] = (se.session_sets ?? [])
          .slice()
          .sort((a, b) => a.set_number - b.set_number)
          .map((s) => ({
            id: s.id,
            sessionExerciseId: s.session_exercise_id,
            setNumber: s.set_number,
            weightKg: s.weight_kg,
            reps: s.reps,
            rpe: s.rpe ?? null,
            setType: setTypeOf({ setType: (s.set_type ?? undefined) as SetType | undefined }),
            ...(s.duration_seconds != null ? { durationSeconds: s.duration_seconds } : {}),
            isCompleted: s.is_completed,
          }));
        return {
          id: se.id,
          sessionId: se.session_id,
          exerciseId: se.exercise_id,
          exerciseName: se.exercises?.name ?? undefined,
          ...(se.exercises?.name_es ? { exerciseNameEs: se.exercises.name_es } : {}),
          orderIndex: se.order_index,
          supersetGroup: se.superset_group ?? null,
          athleteNotes: se.notes ?? null,
          sets,
        };
      });

    return {
      id: row.id,
      title: row.title,
      routineId: row.routine_id ?? null,
      userId: row.user_id ?? null,
      startedAt: row.started_at,
      finishedAt: row.finished_at ?? null,
      exercises,
      trainerFeedback: row.trainer_feedback ?? null,
      reviewedAt: row.reviewed_at ?? null,
      reviewedBy: row.reviewed_by ?? null,
      reviewerName: creatorDisplayName(row.reviewer),
      feeling: normalizeFeeling(row.feeling),
      feelingNote: row.feeling_note ?? null,
      editedAt: row.edited_at ?? null,
      createdAt: row.created_at ?? undefined,
      updatedAt: row.updated_at ?? undefined,
    };
  }
}
