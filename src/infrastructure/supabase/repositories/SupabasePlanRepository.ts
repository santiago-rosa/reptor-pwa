import type { SupabaseClient } from '@supabase/supabase-js'
import type { Plan } from '@/domain/entities/Plan'
import type { IPlanRepository, CreatePlanInput, UpdatePlanInput } from '@/domain/repositories/IPlanRepository'
import type { PlanRow } from '../types/PlanRow'
import { creatorDisplayName, getCurrentUserId } from '../currentUser'

export const PLAN_SELECT = '*, creator:profiles!plans_created_by_fkey(full_name, email)'

export class SupabasePlanRepository implements IPlanRepository {
  private readonly client: SupabaseClient

  constructor(client: SupabaseClient) {
    this.client = client
  }

  private getUserId(): Promise<string> {
    return getCurrentUserId(this.client)
  }

  async findAll(targetUserId?: string): Promise<Plan[]> {
    const userId = targetUserId ?? (await this.getUserId())
    const { data, error } = await this.client
      .from('plans')
      .select(PLAN_SELECT)
      .eq('user_id', userId)
      .order('name', { ascending: true })

    if (error) {
      throw new Error(`Failed to fetch plans: ${error.message}`)
    }

    return ((data ?? []) as PlanRow[]).map((row) => this.toDomain(row))
  }

  async findById(id: string, targetUserId?: string): Promise<Plan | null> {
    const userId = targetUserId ?? (await this.getUserId())
    const { data, error } = await this.client
      .from('plans')
      .select(PLAN_SELECT)
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle()

    if (error) {
      throw new Error(`Failed to fetch plan: ${error.message}`)
    }

    if (!data) return null
    return this.toDomain(data as PlanRow)
  }

  async save(input: CreatePlanInput): Promise<Plan> {
    const userId = input.userId || (await this.getUserId())
    const { data, error } = await this.client
      .from('plans')
      .insert({
        name: input.name,
        user_id: userId,
      })
      .select(PLAN_SELECT)
      .single()

    if (error || !data) {
      throw new Error(`Failed to create plan: ${error?.message ?? 'Unknown error'}`)
    }

    return this.toDomain(data as PlanRow)
  }

  async update(input: UpdatePlanInput): Promise<Plan> {
    const userId = input.targetUserId ?? (await this.getUserId())
    const { data, error } = await this.client
      .from('plans')
      .update({
        name: input.name,
        updated_at: new Date().toISOString(),
      })
      .eq('id', input.id)
      .eq('user_id', userId)
      .select(PLAN_SELECT)
      .single()

    if (error || !data) {
      throw new Error(`Failed to update plan: ${error?.message ?? 'Unknown error'}`)
    }

    return this.toDomain(data as PlanRow)
  }

  async delete(id: string, targetUserId?: string): Promise<void> {
    const userId = targetUserId ?? (await this.getUserId())
    const { error } = await this.client
      .from('plans')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)

    if (error) {
      throw new Error(`Failed to delete plan: ${error.message}`)
    }
  }

  private toDomain(row: PlanRow): Plan {
    return {
      id: row.id,
      name: row.name,
      userId: row.user_id ?? null,
      createdBy: row.created_by ?? undefined,
      createdByName: creatorDisplayName(row.creator),
      createdAt: row.created_at ?? undefined,
      updatedAt: row.updated_at ?? undefined,
    }
  }
}
