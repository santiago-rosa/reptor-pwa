/** Help & feedback and the beta tag (P34.3). */
const en = {
  support: {
    beta: 'Beta',
    freeDuringBeta: 'Free during the beta',
    helpTitle: 'Help & feedback',
    helpBody: 'Found a bug, have an idea, or need a hand? Write to us, we read everything.',
    helpButton: 'Message us on WhatsApp',
    /** Prefilled WhatsApp text: the account, so the reply can find it */
    prefill: (email: string) => `Hi Reptor! (${email})\n\n`,
  },
}

const es: typeof en = {
  support: {
    beta: 'Beta',
    freeDuringBeta: 'Gratis durante la beta',
    helpTitle: 'Ayuda y sugerencias',
    helpBody: '¿Encontraste un error, tienes una idea o necesitas ayuda? Escríbenos, leemos todo.',
    helpButton: 'Escríbenos por WhatsApp',
    prefill: (email) => `¡Hola Reptor! (${email})\n\n`,
  },
}

export const supportMessages = { en, es }
