/** Athlete side of coaching (my trainers, invites, join page, badges) and install prompts (P25.2). */
const en = {
  myTrainers: {
    title: 'My trainers',
    noCoach: "You don't have a coach yet",
    noCoachBody:
      'Working with a coach? Ask them to send you an invite link from Reptor. Open it and accept, and they can plan your routines and follow your progress. You can disconnect at any time.',
    disconnect: 'Disconnect',
    disconnectBody: (name: string) =>
      `The plans ${name} created for you will be removed from your routines. Your history stays yours. ${name} keeps read-only access to workouts logged until today, but won't see new ones.`,
    confirmDisconnect: 'Confirm disconnect',
  },
  invites: {
    pending: 'Pending trainer invites',
    trainerInvite: 'Trainer invite',
    wantsToCoach: (name: string) => `${name} wants to coach you`,
    accept: 'Accept',
    decline: 'Decline',
    accessNote: (name: string) =>
      `${name} will be able to view your workout history and progress, and assign plans and routines to you. Their plans are view-only for you, and your own routines and history stay yours. You can disconnect anytime from your Profile.`,
  },
  join: {
    goToRoutines: 'Go to my routines',
    loadFailed: "Couldn't load this invite",
    connected: "You're connected",
    connectedBody: (name: string) => `${name} is now one of your trainers.`,
    continue: 'Continue',
    notFound: 'Invite not found',
    notFoundBody: 'This invite link is invalid, was already used, or was cancelled.',
    ownInvite: 'This is your own invite',
    ownInviteBody: 'Share this link with the athlete you want to coach.',
    alreadyConnected: 'Already connected',
    alreadyConnectedBody: (name: string) => `${name} is already one of your trainers.`,
    someoneElse: 'This invite is for someone else',
    someoneElseBody: (name: string) =>
      `${name} sent this invite to a different email address. Sign in with that account to accept it.`,
  },
  badges: {
    assignedBy: (label: string) => `Assigned by ${label}`,
    assignedByOnly: (label: string) => `Assigned by ${label}. Only they can change it.`,
    viewOnly: 'View only',
    gym: 'Gym',
    fromGym: (gym: string) => `From your gym, ${gym}`,
  },
  install: {
    title: 'Install Reptor',
    body: 'Opens full screen from your home screen and works offline at the gym.',
    notNow: 'Not now',
    // **bold**, and {share} / {add} / {menu} for the browser's icons
    steps: {
      'ios-safari': [
        'Tap **⋯** next to the address bar (or **Share** {share})',
        'Scroll down and choose **Add to Home Screen** {add}',
        'Keep **Open as Web App** on, then tap **Add**',
      ],
      'ios-chrome': [
        'Tap **Share** {share} in the address bar (or **⋯** → **Share**)',
        'Choose **Add to Home Screen** {add}',
      ],
      ios: ['Tap **Share** {share} in the browser bar', 'Scroll down and choose **Add to Home Screen** {add}'],
      'firefox-android': ['Tap the menu {menu}', 'Choose **Install** (or **Add to Home screen**)'],
      'mac-safari': ['Open the **File** menu (or Share {share})', 'Choose **Add to Dock**'],
    } as Record<string, string[]>,
  },
}

const es: typeof en = {
  myTrainers: {
    title: 'Mis entrenadores',
    noCoach: 'Todavía no tienes entrenador',
    noCoachBody:
      '¿Entrenas con alguien? Pídele que te envíe un enlace de invitación desde Reptor. Ábrelo y acéptalo, y podrá planificar tus rutinas y seguir tu progreso. Puedes desconectarte cuando quieras.',
    disconnect: 'Desconectar',
    disconnectBody: (name) =>
      `Los planes que ${name} creó para ti se quitarán de tus rutinas. Tu historial sigue siendo tuyo. ${name} conserva acceso de solo lectura a los entrenamientos registrados hasta hoy, pero no verá los nuevos.`,
    confirmDisconnect: 'Sí, desconectar',
  },
  invites: {
    pending: 'Invitaciones de entrenadores pendientes',
    trainerInvite: 'Invitación de entrenador',
    wantsToCoach: (name) => `${name} quiere ser tu entrenador`,
    accept: 'Aceptar',
    decline: 'Rechazar',
    accessNote: (name) =>
      `${name} podrá ver tu historial de entrenamientos y tu progreso, y asignarte planes y rutinas. Sus planes serán de solo lectura para ti, y tus propias rutinas e historial siguen siendo tuyos. Puedes desconectarte cuando quieras desde tu Perfil.`,
  },
  join: {
    goToRoutines: 'Ir a mis rutinas',
    loadFailed: 'No se pudo cargar esta invitación',
    connected: 'Ya están conectados',
    connectedBody: (name) => `${name} ahora es uno de tus entrenadores.`,
    continue: 'Continuar',
    notFound: 'No se encontró la invitación',
    notFoundBody: 'Este enlace de invitación no es válido, ya se usó o fue cancelado.',
    ownInvite: 'Esta es tu propia invitación',
    ownInviteBody: 'Comparte este enlace con el atleta que quieres entrenar.',
    alreadyConnected: 'Ya están conectados',
    alreadyConnectedBody: (name) => `${name} ya es uno de tus entrenadores.`,
    someoneElse: 'Esta invitación es para otra persona',
    someoneElseBody: (name) =>
      `${name} envió esta invitación a otro correo. Inicia sesión con esa cuenta para aceptarla.`,
  },
  badges: {
    assignedBy: (label) => `Asignado por ${label}`,
    assignedByOnly: (label) => `Asignado por ${label}. Solo esa persona puede cambiarlo.`,
    viewOnly: 'Solo lectura',
    gym: 'Gimnasio',
    fromGym: (gym: string) => `De tu gimnasio, ${gym}`,
  },
  install: {
    title: 'Instalar Reptor',
    body: 'Se abre a pantalla completa desde tu pantalla de inicio y funciona sin conexión en el gimnasio.',
    notNow: 'Ahora no',
    steps: {
      'ios-safari': [
        'Toca **⋯** junto a la barra de direcciones (o **Compartir** {share})',
        'Desliza hacia abajo y elige **Agregar a pantalla de inicio** {add}',
        'Deja activado **Abrir como app web** y toca **Agregar**',
      ],
      'ios-chrome': [
        'Toca **Compartir** {share} en la barra de direcciones (o **⋯** → **Compartir**)',
        'Elige **Agregar a pantalla de inicio** {add}',
      ],
      ios: ['Toca **Compartir** {share} en la barra del navegador', 'Desliza hacia abajo y elige **Agregar a pantalla de inicio** {add}'],
      'firefox-android': ['Toca el menú {menu}', 'Elige **Instalar** (o **Agregar a pantalla de inicio**)'],
      'mac-safari': ['Abre el menú **Archivo** (o Compartir {share})', 'Elige **Agregar al Dock**'],
    },
  },
}

export const coachingMessages = { en, es }
