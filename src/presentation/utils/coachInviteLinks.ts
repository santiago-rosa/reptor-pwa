/** The address a coach invite link opens (P35.2); it survives sign-in (postLoginRedirect) */
export const coachJoinUrl = (code: string, origin = window.location.origin): string => `${origin}/coach/join/${code}`

/** Where a new coach lands once Trainer Mode is on */
export const TRAINER_HOME = '/trainer/clients'
