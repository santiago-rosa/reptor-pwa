/** The address a gym's coach or member link opens (P36.2); it survives sign-in (postLoginRedirect) */
export const gymJoinUrl = (code: string, origin = window.location.origin): string => `${origin}/gym/join/${code}`

/** A gym's members list (P36.3) and its owner's settings (P36.7a) */
export const gymMembersPath = (orgId: string): string => `/gyms/${orgId}/members`
export const gymSettingsPath = (orgId: string): string => `/gyms/${orgId}/settings`
export const gymInvitePath = (orgId: string): string => `/gyms/${orgId}/invite`

/** A gym member's page and its routine builder (P36.4b) */
export const gymMemberPath = (orgId: string, memberId: string): string => `/gyms/${orgId}/members/${memberId}`
export const gymNewRoutinePath = (orgId: string, memberId: string, planId?: string): string =>
  `${gymMemberPath(orgId, memberId)}/routines/new${planId ? `?planId=${planId}` : ''}`
export const gymEditRoutinePath = (orgId: string, memberId: string, routineId: string): string =>
  `${gymMemberPath(orgId, memberId)}/routines/${routineId}/edit`

/** A gym's template library and its routine builder (P36.5b) */
export const gymTemplatesPath = (orgId: string): string => `/gyms/${orgId}/templates`
export const gymNewTemplateRoutinePath = (orgId: string, planId?: string): string =>
  `${gymTemplatesPath(orgId)}/routines/new${planId ? `?planId=${planId}` : ''}`
export const gymEditTemplateRoutinePath = (orgId: string, routineId: string): string => `${gymTemplatesPath(orgId)}/routines/${routineId}/edit`

/** One of a gym member's workouts (P36.6) */
export const gymSessionPath = (orgId: string, memberId: string, sessionId: string): string =>
  `${gymMemberPath(orgId, memberId)}/workouts/${sessionId}`
export const gymMemberWorkoutsPath = (orgId: string, memberId: string): string => `${gymMemberPath(orgId, memberId)}?tab=workouts`
