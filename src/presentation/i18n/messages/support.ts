/** Help & feedback and the beta tag (P34.3); the crash screen and not-found page (P34.4). */
const en = {
  support: {
    beta: 'Beta',
    freeDuringBeta: 'Free during the beta',
    helpTitle: 'Help & feedback',
    helpBody: 'Found a bug, have an idea, or need a hand? Write to us, we read everything.',
    helpButton: 'Message us on WhatsApp',
    /** Prefilled WhatsApp text: the account and the app version, so the reply can find and trace it */
    prefill: (email: string, version: string) => `Hi Reptor! (${email})\nReptor ${version}\n\n`,
    version: (version: string) => `Version ${version}`,
  },
  update: {
    ready: 'A new version of Reptor is ready',
    apply: 'Update',
  },
  crash: {
    title: 'Something went wrong',
    body: "Reptor hit an unexpected error. A workout in progress is saved on this device, so reloading won't lose it.",
    reload: 'Reload',
    goHome: 'Go to home',
    report: 'Tell us what happened',
    /** Prefilled WhatsApp text, with the error so it can be traced */
    prefill: (detail: string) => `Hi Reptor! The app crashed.\n(${detail})\n\n`,
  },
  notFound: {
    title: 'Page not found',
    body: "This link doesn't go anywhere in Reptor. It may be old or mistyped.",
    goHome: 'Go to Reptor',
  },
}

const es: typeof en = {
  support: {
    beta: 'Beta',
    freeDuringBeta: 'Gratis durante la beta',
    helpTitle: 'Ayuda y sugerencias',
    helpBody: '¿Encontraste un error, tienes una idea o necesitas ayuda? Escríbenos, leemos todo.',
    helpButton: 'Escríbenos por WhatsApp',
    prefill: (email, version) => `¡Hola Reptor! (${email})\nReptor ${version}\n\n`,
    version: (version) => `Versión ${version}`,
  },
  update: {
    ready: 'Hay una nueva versión de Reptor',
    apply: 'Actualizar',
  },
  crash: {
    title: 'Algo salió mal',
    body: 'Reptor tuvo un error inesperado. Un entrenamiento en curso queda guardado en este dispositivo, así que recargar no lo pierde.',
    reload: 'Recargar',
    goHome: 'Ir al inicio',
    report: 'Cuéntanos qué pasó',
    prefill: (detail) => `¡Hola Reptor! La app falló.\n(${detail})\n\n`,
  },
  notFound: {
    title: 'Página no encontrada',
    body: 'Este enlace no lleva a ninguna parte de Reptor. Puede ser viejo o estar mal escrito.',
    goHome: 'Ir a Reptor',
  },
}

export const supportMessages = { en, es }
