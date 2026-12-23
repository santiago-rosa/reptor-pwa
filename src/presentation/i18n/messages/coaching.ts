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
    // **bold** for the browser's own labels, and {share} / {add} / {menu} / {lines} / {install} for
    // its icons. Each step says where to look (P40.3)
    steps: {
      'ios-safari': [
        "Tap the **Share** button {share} (a square with an arrow pointing up) at the bottom of the screen. Don't see it? Tap **⋯** first. On iPad it's at the top.",
        'Scroll down and tap **Add to Home Screen** {add}',
        'Leave **Open as Web App** on and tap **Add** (top right)',
      ],
      'ios-chrome': [
        "Tap the **Share** button {share} (a square with an arrow pointing up) at the right end of the address bar. Don't see it? Tap **⋯** → **Share**.",
        'Scroll down and tap **Add to Home Screen** {add}',
        'Tap **Add** (top right)',
      ],
      ios: [
        "Tap the **Share** button {share} (a square with an arrow pointing up) in the browser's toolbar or menu",
        'Scroll down and tap **Add to Home Screen** {add}',
        'Tap **Add** (top right)',
      ],
      'android-chrome': [
        'Tap the menu {menu} (three dots) at the top right of the screen',
        'Tap **Install app** or **Add to Home screen** {add}',
        'Tap **Install** to confirm',
      ],
      samsung: [
        'Tap the menu {lines} (three lines) at the bottom right of the screen',
        'Tap **Add page to** {add}, then **Home screen**',
        'Tap **Add** to confirm',
      ],
      'firefox-android': [
        'Tap the menu {menu} (three dots), at the top or bottom right of the screen',
        'Tap **Add app to Home screen** (or **Install**)',
        'Tap **Add** to confirm',
      ],
      'desktop-chromium': [
        'Click the install icon {install} at the right end of the address bar',
        'No icon? Open the menu {menu} (top right) → **Cast, save and share** → **Install page as app**. In Edge: **⋯** → **Apps** → **Install this site as an app**',
        'Click **Install**',
      ],
      'mac-safari': [
        "Click **File** in the menu bar at the top of the screen (or the **Share** button {share} in Safari's toolbar)",
        'Choose **Add to Dock**',
        'Click **Add**',
      ],
    } as Record<string, string[]>,
    // Browsers that can't install: what to do instead
    cannotInstall: {
      'desktop-firefox': "Firefox can't install apps on a computer. Open Reptor in **Chrome**, **Edge** or **Safari** to install it, or keep using it here.",
    } as Record<string, string>,
    // iPhone/iPad keep the home-screen app's storage apart from the browser's
    iosSignInAgain: 'The app on your Home Screen starts fresh: sign in once more there.',
    pendingBeforeInstall: (n: number) =>
      n === 1
        ? '1 workout is still waiting to sync. Sync it before installing, or it stays in this browser.'
        : `${n} workouts are still waiting to sync. Sync them before installing, or they stay in this browser.`,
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
        'Toca el botón **Compartir** {share} (un cuadrado con una flecha hacia arriba) abajo en la pantalla. ¿No lo ves? Toca primero **⋯**. En iPad está arriba.',
        'Desliza hacia abajo y toca **Agregar a pantalla de inicio** {add}',
        'Deja activado **Abrir como app web** y toca **Agregar** (arriba a la derecha)',
      ],
      'ios-chrome': [
        'Toca el botón **Compartir** {share} (un cuadrado con una flecha hacia arriba) a la derecha de la barra de direcciones. ¿No lo ves? Toca **⋯** → **Compartir**.',
        'Desliza hacia abajo y toca **Agregar a pantalla de inicio** {add}',
        'Toca **Agregar** (arriba a la derecha)',
      ],
      ios: [
        'Toca el botón **Compartir** {share} (un cuadrado con una flecha hacia arriba) en la barra o el menú del navegador',
        'Desliza hacia abajo y toca **Agregar a pantalla de inicio** {add}',
        'Toca **Agregar** (arriba a la derecha)',
      ],
      'android-chrome': [
        'Toca el menú {menu} (tres puntos) arriba a la derecha de la pantalla',
        'Toca **Instalar app** o **Agregar a la pantalla principal** {add}',
        'Toca **Instalar** para confirmar',
      ],
      samsung: [
        'Toca el menú {lines} (tres líneas) abajo a la derecha de la pantalla',
        'Toca **Agregar página a** {add} y luego **Pantalla de inicio**',
        'Toca **Agregar** para confirmar',
      ],
      'firefox-android': [
        'Toca el menú {menu} (tres puntos), arriba o abajo a la derecha de la pantalla',
        'Toca **Agregar app a la pantalla de inicio** (o **Instalar**)',
        'Toca **Agregar** para confirmar',
      ],
      'desktop-chromium': [
        'Haz clic en el ícono de instalar {install} a la derecha de la barra de direcciones',
        '¿No está el ícono? Abre el menú {menu} (arriba a la derecha) → **Transmitir, guardar y compartir** → **Instalar página como app**. En Edge: **⋯** → **Aplicaciones** → **Instalar este sitio como una aplicación**',
        'Haz clic en **Instalar**',
      ],
      'mac-safari': [
        'Haz clic en **Archivo** en la barra de menús, arriba de la pantalla (o en el botón **Compartir** {share} de Safari)',
        'Elige **Agregar al Dock**',
        'Haz clic en **Agregar**',
      ],
    },
    cannotInstall: {
      'desktop-firefox': 'Firefox no puede instalar apps en una computadora. Abre Reptor en **Chrome**, **Edge** o **Safari** para instalarla, o sigue usándola aquí.',
    },
    iosSignInAgain: 'La app de tu pantalla de inicio empieza de cero: vuelve a iniciar sesión ahí una vez.',
    pendingBeforeInstall: (n) =>
      n === 1
        ? '1 entrenamiento todavía no se sincronizó. Sincronízalo antes de instalar, o se queda en este navegador.'
        : `${n} entrenamientos todavía no se sincronizaron. Sincronízalos antes de instalar, o se quedan en este navegador.`,
  },
}

export const coachingMessages = { en, es }
