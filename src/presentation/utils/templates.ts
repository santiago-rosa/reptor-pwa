/** Draft scope for the template builder (client scopes are UUIDs, so this can't collide). */
export const TEMPLATE_DRAFT_SCOPE = 'templates'

export const templatesPath = '/trainer/templates'
export const newTemplateRoutinePath = (planId?: string | null) =>
  `/trainer/templates/routines/new${planId ? `?planId=${encodeURIComponent(planId)}` : ''}`
export const editTemplateRoutinePath = (routineId: string) => `/trainer/templates/routines/${routineId}/edit`
