import type { CreatorEmbed } from '../currentUser'

export interface PlanRow {
  id: string
  name: string
  user_id?: string | null
  created_by?: string | null
  is_template?: boolean | null
  creator?: CreatorEmbed | null
  created_at?: string | null
  updated_at?: string | null
}
