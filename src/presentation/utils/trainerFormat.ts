export const trainerLabel = (name: string | null | undefined, email: string | null | undefined) =>
  name || email || 'A trainer'

export const inviteLinkFor = (code: string, origin = window.location.origin) => `${origin}/join/${code}`
