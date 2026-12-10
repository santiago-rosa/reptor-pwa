import type { Dictionary } from './en'

/** Spanish (P25.1). Neutral Latin American Spanish, addressing the user as "tú". */
export const es: Dictionary = {
  common: {
    exercise: 'Ejercicio',
    signOut: 'Cerrar sesión',
    close: 'Cerrar',
  },
  nav: {
    routines: 'Rutinas',
    history: 'Historial',
    progress: 'Progreso',
    profile: 'Perfil',
    clients: 'Clientes',
    templates: 'Plantillas',
    athlete: 'Atleta',
    trainerBadge: 'Entrenador',
    switchToAthlete: 'Cambiar a modo atleta',
    trainerNavigation: 'Navegación del entrenador',
    trainerMobileNavigation: 'Navegación móvil del entrenador',
  },
  profileMenu: {
    dialogLabel: 'Menú de perfil',
    closeLabel: 'Cerrar menú de perfil',
    fallbackName: 'Atleta',
    switchToTrainer: 'Cambiar a modo entrenador',
    coachTitle: 'Entrena a otros atletas',
    coachBody: 'Gestiona los planes, rutinas y progreso de tus clientes. Tus propios entrenamientos no cambian.',
    becomeTrainer: 'Hacerme entrenador',
    enabling: 'Activando…',
    loadingProfile: 'Cargando perfil…',
    enableFailed: 'No se pudo activar el modo entrenador',
    language: 'Idioma',
  },
}
