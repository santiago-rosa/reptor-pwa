/** The address a gym's coach or member link opens (P36.2); it survives sign-in (postLoginRedirect) */
export const gymJoinUrl = (code: string, origin = window.location.origin): string => `${origin}/gym/join/${code}`
