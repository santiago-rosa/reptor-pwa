/** Coach access (P35.1): an athlete asks for Trainer Mode, the admin approves or declines. */
const en = {
  coachAccess: {
    body: "Manage your clients' plans, routines and progress. Reptor is in a private beta for coaches: ask for access and we'll switch Trainer Mode on for you.",
    request: 'Request coach access',
    requesting: 'Sending…',
    pendingTitle: 'Request sent',
    pendingBody: "We'll switch Trainer Mode on once it's approved, usually within a day. Come back here to check.",
    tellUs: 'Tell us about you on WhatsApp',
    /** Prefilled WhatsApp text: the account, so the request can be found */
    prefill: (email: string, version: string) => `Hi Reptor! I'd like coach access. (${email})\nReptor ${version}\n\nI coach: `,
    declinedTitle: "Your request wasn't approved",
    declinedBody: "Message us on WhatsApp if you think that's a mistake, or ask again.",
    requestAgain: 'Ask again',
    revokedTitle: 'Trainer Mode is off',
    revokedBody: 'Reptor turned off Trainer Mode for this account. Message us on WhatsApp if you want to talk about it.',
  },
  coachRequests: {
    title: 'Coach requests',
    subtitle: 'Approving switches Trainer Mode on for that account.',
    requestedOn: (date: string) => `Asked ${date}`,
    approve: 'Approve',
    decline: 'Decline',
  },
}

const es: typeof en = {
  coachAccess: {
    body: 'Gestiona los planes, rutinas y progreso de tus clientes. Reptor está en beta privada para entrenadores: pide acceso y activaremos el modo entrenador por ti.',
    request: 'Pedir acceso de entrenador',
    requesting: 'Enviando…',
    pendingTitle: 'Solicitud enviada',
    pendingBody: 'Activaremos el modo entrenador cuando se apruebe, normalmente en un día. Vuelve aquí para comprobarlo.',
    tellUs: 'Cuéntanos de ti por WhatsApp',
    prefill: (email: string, version: string) => `¡Hola Reptor! Quiero acceso de entrenador. (${email})\nReptor ${version}\n\nEntreno a: `,
    declinedTitle: 'Tu solicitud no fue aprobada',
    declinedBody: 'Escríbenos por WhatsApp si crees que es un error, o vuelve a pedirlo.',
    requestAgain: 'Volver a pedir',
    revokedTitle: 'El modo entrenador está desactivado',
    revokedBody: 'Reptor desactivó el modo entrenador en esta cuenta. Escríbenos por WhatsApp si quieres hablarlo.',
  },
  coachRequests: {
    title: 'Solicitudes de entrenador',
    subtitle: 'Al aprobar se activa el modo entrenador en esa cuenta.',
    requestedOn: (date: string) => `Pidió el ${date}`,
    approve: 'Aprobar',
    decline: 'Rechazar',
  },
}

export const coachAccessMessages = { en, es }
