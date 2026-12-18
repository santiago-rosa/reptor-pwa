import type { SupabaseClient } from '@supabase/supabase-js'
import type { Plan } from '@/domain/entities/Plan'
import type { IPlanRepository, CreatePlanInput, UpdatePlanInput } from '@/domain/repositories/IPlanRepository'
import type { PlanRow } from '../types/PlanRow'
import { creatorDisplayName, getCurrentUserId } from '../currentUser'

/** Which of a user's items to list: all of them (their own library), personal only (a coach's view), or one gym's */
export type ListScope = 'all' | 'personal' | { orgId: string }

export const PLAN_SELECT =
  '*, creator:profiles!plans_created_by_fkey(full_name, email), organization:organizations!plans_org_id_fkey(name)'

export class SupabasePlanRepository implements IPlanRepository {
  private readonly client: SupabaseClient

  constructor(client: SupabaseClient) {
    this.client = client
  }

  private getUserId(): Promise<string> {
    return getCurrentUserId(this.client)
  }

  async findAll(targetUserId?: string, orgId?: string): Promise<Plan[]> {
    // A coach's view of a client is personal coaching only: gym plans live in the gym (P36.4a);
    // a gym's view of a member is that gym's plans only (P36.4b)
    const scope = orgId ? { orgId } : targetUserId !== undefined ? 'personal' : 'all'
    return this.list(targetUserId ?? (await this.getUserId()), false, scope)
  }

  async findTemplates(): Promise<Plan[]> {
    return this.list(await this.getUserId(), true)
  }

  async cloneToClient(templatePlanId: string, clientId: string): Promise<string> {
    const { data, error } = await this.client.rpc('clone_plan_to_client', {
      p_plan_id: templatePlanId,
      p_client_id: clientId,
    })
    if (error || !data) {
      throw new Error(error?.message ?? 'Failed to assign plan')
    }
    return data as string
  }

  private async list(userId: string, templates: boolean, scope: ListScope = 'all'): Promise<Plan[]> {
    let query = this.client.from('plans').select(PLAN_SELECT).eq('user_id', userId).eq('is_template', templates)
    if (scope === 'personal') query = query.is('org_id', null)
    else if (scope !== 'all') query = query.eq('org_id', scope.orgId)
    const { data, error } = await query.order('name', { ascending: true })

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
    // Templates always live in the signed-in trainer's own account
    const userId = (!input.isTemplate && input.userId) || (await this.getUserId())
    const { data, error } = await this.client
      .from('plans')
      .insert({
        name: input.name,
        user_id: userId,
        ...(input.isTemplate ? { is_template: true } : {}),
        ...(input.orgId ? { org_id: input.orgId } : {}),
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
      isTemplate: row.is_template ?? false,
      ...(row.org_id ? { orgId: row.org_id, orgName: row.organization?.name ?? null } : {}),
      createdAt: row.created_at ?? undefined,
      updatedAt: row.updated_at ?? undefined,
    }
  }
}
