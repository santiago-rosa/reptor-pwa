import type { SupabaseClient } from '@supabase/supabase-js'
import type { ListScope } from './SupabasePlanRepository'
import type { Routine } from '@/domain/entities/Routine'
import type { IRoutineRepository, CreateRoutineInput, UpdateRoutineInput } from '@/domain/repositories/IRoutineRepository'
import type { JoinedRoutineRow, RoutineRow } from '../types/RoutineRow'
import { creatorDisplayName, getCurrentUserId } from '../currentUser'

export const ROUTINE_SELECT =
  '*, creator:profiles!routines_created_by_fkey(full_name, email), organization:organizations!routines_org_id_fkey(name), routine_exercises(*, exercises(name, name_es))'

export class SupabaseRoutineRepository implements IRoutineRepository {
  private readonly client: SupabaseClient

  constructor(client: SupabaseClient) {
    this.client = client
  }

  /** undefined: the signed-in user; null: owner-less, a gym's own template (P36.5b) */
  private async owner(targetUserId?: string | null): Promise<string | null> {
    return targetUserId === undefined ? this.getUserId() : targetUserId
  }

  private getUserId(): Promise<string> {
    return getCurrentUserId(this.client)
  }

  async findAll(targetUserId?: string, orgId?: string): Promise<Routine[]> {
    // Personal for a coach's client view (P36.4a); one gym's for a gym's view of a member (P36.4b)
    const scope: ListScope = orgId ? { orgId } : targetUserId !== undefined ? 'personal' : 'all'
    return this.list(targetUserId ?? (await this.getUserId()), false, scope)
  }

  async findTemplates(orgId?: string): Promise<Routine[]> {
    if (!orgId) return this.list(await this.getUserId(), true)
    // A gym's own templates (P36.5b): owner-less, in that gym
    const { data, error } = await this.client
      .from('routines')
      .select(ROUTINE_SELECT)
      .is('user_id', null)
      .eq('org_id', orgId)
      .eq('is_template', true)
      .order('created_at', { ascending: false })
    if (error) {
      throw new Error(`Failed to fetch the gym's templates: ${error.message}`)
    }
    return ((data ?? []) as JoinedRoutineRow[]).map((row) => this.toDomain(row))
  }

  async cloneToGymMember(templateId: string, memberId: string): Promise<string> {
    const { data, error } = await this.client.rpc('clone_gym_routine_to_member', { p_routine_id: templateId, p_member_id: memberId })
    if (error) {
      throw new Error(`Failed to assign the gym template: ${error.message}`)
    }
    return data as string
  }

  async cloneToClient(templateRoutineId: string, clientId: string): Promise<string> {
    const { data, error } = await this.client.rpc('clone_routine_to_client', {
      p_routine_id: templateRoutineId,
      p_client_id: clientId,
    })
    if (error || !data) {
      throw new Error(error?.message ?? 'Failed to assign routine')
    }
    return data as string
  }

  private async list(userId: string, templates: boolean, scope: ListScope = 'all'): Promise<Routine[]> {
    let query = this.client.from('routines').select(ROUTINE_SELECT).eq('user_id', userId).eq('is_template', templates)
    if (scope === 'personal') query = query.is('org_id', null)
    else if (scope !== 'all') query = query.eq('org_id', scope.orgId)
    const { data, error } = await query.order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Failed to fetch routines: ${error.message}`)
    }
    return ((data ?? []) as JoinedRoutineRow[]).map((row) => this.toDomain(row))
  }

  async findById(id: string, targetUserId?: string | null): Promise<Routine | null> {
    const userId = await this.owner(targetUserId)
    let owned = this.client
      .from('routines')
      .select(ROUTINE_SELECT)
      .eq('id', id)
    // An account's row, or (null) a gym's own template, which has no owner (P36.5b)
    owned = userId === null ? owned.is('user_id', null) : owned.eq('user_id', userId)
    const { data, error } = await owned
      .maybeSingle()
    if (error) {
      throw new Error(`Failed to fetch routine: ${error.message}`)
    }
    if (!data) return null
    return this.toDomain(data as JoinedRoutineRow)
  }

  async save(input: CreateRoutineInput): Promise<Routine> {
    // Templates always live in the signed-in trainer's own account
    // Templates live in the signed-in trainer's account, or (with orgId) in no one's: the gym's (P36.5b)
    const userId = input.isTemplate && input.orgId ? null : (!input.isTemplate && input.userId) || (await this.getUserId())
    const { data: routineData, error: routineError } = await this.client
      .from('routines')
      .insert({
        name: input.name,
        plan_id: input.planId ?? null,
        user_id: userId,
        notes: input.notes ?? null,
        ...(input.isTemplate ? { is_template: true } : {}),
        ...(input.orgId ? { org_id: input.orgId } : {}),
      })
      .select('*')
      .single()
    if (routineError || !routineData) {
      throw new Error(`Failed to create routine: ${routineError?.message ?? 'Unknown error'}`)
    }
    const createdRoutine = routineData as RoutineRow

    if (input.exercises && input.exercises.length > 0) {
      const exerciseInserts = input.exercises.map((ex) => ({
        routine_id: createdRoutine.id,
        exercise_id: ex.exerciseId,
        order_index: ex.orderIndex,
        sets: ex.sets,
        reps_min: ex.repsMin,
        reps_max: ex.repsMax ?? null,
        notes: ex.notes ?? null,
        superset_group: ex.supersetGroup ?? null,
        target_seconds: ex.targetSeconds ?? null,
      }))
      const { error: exercisesError } = await this.client.from('routine_exercises').insert(exerciseInserts)
      if (exercisesError) {
        await this.client.from('routines').delete().eq('id', createdRoutine.id)
        throw new Error(`Failed to create routine exercises: ${exercisesError.message}`)
      }
    }

    const fullRoutine = await this.findById(createdRoutine.id, userId)
    if (!fullRoutine) {
      throw new Error('Failed to retrieve newly created routine')
    }
    return fullRoutine
  }

  async update(input: UpdateRoutineInput): Promise<Routine> {
    const userId = await this.owner(input.targetUserId)
    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    }
    if (input.name !== undefined) updatePayload.name = input.name
    if (input.planId !== undefined) updatePayload.plan_id = input.planId
    if (input.notes !== undefined) updatePayload.notes = input.notes

    let owned = this.client
      .from('routines')
      .update(updatePayload)
      .eq('id', input.id)
    // An account's row, or (null) a gym's own template, which has no owner (P36.5b)
    owned = userId === null ? owned.is('user_id', null) : owned.eq('user_id', userId)
    const { error: routineError } = await owned
    if (routineError) {
      throw new Error(`Failed to update routine: ${routineError.message}`)
    }

    if (input.exercises !== undefined) {
      const { error: deleteError } = await this.client.from('routine_exercises').delete().eq('routine_id', input.id)
      if (deleteError) {
        throw new Error(`Failed to clear old routine exercises: ${deleteError.message}`)
      }

      if (input.exercises.length > 0) {
        const exerciseInserts = input.exercises.map((ex) => ({
          routine_id: input.id,
          exercise_id: ex.exerciseId,
          order_index: ex.orderIndex,
          sets: ex.sets,
          reps_min: ex.repsMin,
          reps_max: ex.repsMax ?? null,
          notes: ex.notes ?? null,
          superset_group: ex.supersetGroup ?? null,
          target_seconds: ex.targetSeconds ?? null,
        }))
        const { error: insertError } = await this.client.from('routine_exercises').insert(exerciseInserts)
        if (insertError) {
          throw new Error(`Failed to update routine exercises: ${insertError.message}`)
        }
      }
    }

    const updated = await this.findById(input.id, userId)
    if (!updated) {
      throw new Error(`Routine with id ${input.id} not found after update`)
    }
    return updated
  }

  async delete(id: string, targetUserId?: string | null): Promise<void> {
    const userId = await this.owner(targetUserId)
    let owned = this.client
      .from('routines')
      .delete()
      .eq('id', id)
    // An account's row, or (null) a gym's own template, which has no owner (P36.5b)
    owned = userId === null ? owned.is('user_id', null) : owned.eq('user_id', userId)
    const { error } = await owned
    if (error) {
      throw new Error(`Failed to delete routine: ${error.message}`)
    }
  }

  async assignToPlan(routineId: string, planId: string | null, targetUserId?: string | null): Promise<void> {
    const userId = await this.owner(targetUserId)
    let owned = this.client
      .from('routines')
      .update({ plan_id: planId, updated_at: new Date().toISOString() })
      .eq('id', routineId)
    // An account's row, or (null) a gym's own template, which has no owner (P36.5b)
    owned = userId === null ? owned.is('user_id', null) : owned.eq('user_id', userId)
    const { error } = await owned
    if (error) {
      throw new Error(`Failed to assign routine to plan: ${error.message}`)
    }
  }

  private toDomain(row: JoinedRoutineRow): Routine {
    const exercises = (row.routine_exercises ?? [])
      .slice()
      .sort((a, b) => a.order_index - b.order_index)
      .map((re) => ({
        id: re.id,
        routineId: re.routine_id,
        exerciseId: re.exercise_id,
        exerciseName: re.exercises?.name ?? undefined,
        ...(re.exercises?.name_es ? { exerciseNameEs: re.exercises.name_es } : {}),
        orderIndex: re.order_index,
        sets: re.sets,
        repsMin: re.reps_min,
        repsMax: re.reps_max ?? null,
        notes: re.notes ?? null,
        supersetGroup: re.superset_group ?? null,
        targetSeconds: re.target_seconds ?? null,
      }))

    return {
      id: row.id,
      name: row.name,
      planId: row.plan_id ?? null,
      userId: row.user_id ?? null,
      createdBy: row.created_by ?? undefined,
      createdByName: creatorDisplayName(row.creator),
      isTemplate: row.is_template ?? false,
      ...(row.org_id ? { orgId: row.org_id, orgName: row.organization?.name ?? null } : {}),
      notes: row.notes ?? null,
      exercises,
      createdAt: row.created_at ?? undefined,
      updatedAt: row.updated_at ?? undefined,
    }
  }
}
