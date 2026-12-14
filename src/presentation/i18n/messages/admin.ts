/** Admin mode, for the app owner (P33.1, P33.2). */
const en = {
  admin: {
    badge: 'Admin',
    openAdmin: 'Open admin mode',
    backToApp: 'Back to the app',
    overviewTitle: 'Overview',
    overviewSubtitle: "What's going on across Reptor",
    refresh: 'Refresh',
    refreshing: 'Refreshing…',
    stats: {
      totalUsers: 'Users',
      totalCoaches: 'Coaches',
      activeLinks: 'Coached clients',
      pendingInvites: 'Pending invites',
      signupsLast7Days: 'Sign-ups, 7 days',
      workoutsLast7Days: 'Workouts, 7 days',
      activeAthletesLast7Days: 'Athletes training, 7 days',
    },
    coachesTitle: 'Coaches',
    coachesCount: (n: number) => (n === 1 ? '1 coach' : `${n} coaches`),
    searchCoaches: 'Search by name or email',
    noCoaches: 'No coaches yet',
    noCoachesMatch: 'No coaches match your search',
    noActivity: 'No activity yet',
    columns: {
      name: 'Coach',
      signedUpAt: 'Signed up',
      activeClients: 'Clients',
      pendingInvites: 'Pending invites',
      lastActivityAt: 'Last activity',
    },
    lastActivityHint: 'Last plan, routine or template edit, or workout feedback',
  },
}

const es: typeof en = {
  admin: {
    badge: 'Admin',
    openAdmin: 'Abrir modo admin',
    backToApp: 'Volver a la app',
    overviewTitle: 'Resumen',
    overviewSubtitle: 'Lo que está pasando en Reptor',
    refresh: 'Actualizar',
    refreshing: 'Actualizando…',
    stats: {
      totalUsers: 'Usuarios',
      totalCoaches: 'Entrenadores',
      activeLinks: 'Clientes con entrenador',
      pendingInvites: 'Invitaciones pendientes',
      signupsLast7Days: 'Registros, 7 días',
      workoutsLast7Days: 'Entrenamientos, 7 días',
      activeAthletesLast7Days: 'Atletas entrenando, 7 días',
    },
    coachesTitle: 'Entrenadores',
    coachesCount: (n) => (n === 1 ? '1 entrenador' : `${n} entrenadores`),
    searchCoaches: 'Buscar por nombre o email',
    noCoaches: 'Todavía no hay entrenadores',
    noCoachesMatch: 'Ningún entrenador coincide con la búsqueda',
    noActivity: 'Sin actividad todavía',
    columns: {
      name: 'Entrenador',
      signedUpAt: 'Registro',
      activeClients: 'Clientes',
      pendingInvites: 'Invitaciones pendientes',
      lastActivityAt: 'Última actividad',
    },
    lastActivityHint: 'Última edición de un plan, rutina o plantilla, o comentario sobre un entrenamiento',
  },
}

export const adminMessages = { en, es }
