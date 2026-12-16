import type { Dictionary } from './en'
import { sharedMessages } from '../messages/shared'
import { errorMessages } from '../messages/errors'
import { authMessages } from '../messages/auth'
import { routineMessages } from '../messages/routines'
import { builderMessages } from '../messages/builder'
import { exerciseMessages } from '../messages/exercises'
import { workoutMessages } from '../messages/workout'
import { historyMessages } from '../messages/history'
import { coachingMessages } from '../messages/coaching'
import { trainerMessages } from '../messages/trainer'
import { importMessages } from '../messages/import'
import { adminMessages } from '../messages/admin'
import { legalMessages } from '../messages/legal'
import { supportMessages } from '../messages/support'

/** Spanish (P25.1). Neutral Latin American Spanish, addressing the user as "tú". */
export const es: Dictionary = {
  ...adminMessages.es,
  ...legalMessages.es,
  ...supportMessages.es,
  ...importMessages.es,
  ...trainerMessages.es,
  ...coachingMessages.es,
  ...historyMessages.es,
  ...workoutMessages.es,
  ...exerciseMessages.es,
  ...builderMessages.es,
  ...sharedMessages.es,
  errors: errorMessages.es,
  ...authMessages.es,
  ...routineMessages.es,
  app: {
    title: 'Reptor · Registro de entrenamientos',
  },
  common: {
    exercise: 'Ejercicio',
    signOut: 'Cerrar sesión',
    close: 'Cerrar',
    cancel: 'Cancelar',
    delete: 'Eliminar',
    save: 'Guardar',
    saving: 'Guardando...',
    create: 'Crear',
    retry: 'Reintentar',
    rename: 'Renombrar',
    back: 'Atrás',
    done: 'Listo',
    edit: 'Editar',
    remove: 'Quitar',
    start: 'Empezar',
    current: 'Actual',
    optional: 'opcional',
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
    modeSwitch: 'Modo',
    trainerNavigation: 'Navegación del entrenador',
    trainerMobileNavigation: 'Navegación móvil del entrenador',
  },
  profileMenu: {
    pageTitle: 'Perfil',
    coaching: 'Entrenamiento de clientes',
    trainerModeOn: 'Eres entrenador en Reptor.',
    openProfile: 'Abrir tu perfil',
    fallbackName: 'Atleta',
    switchToTrainer: 'Cambiar a modo entrenador',
    coachTitle: 'Entrena a otros atletas',
    coachBody: 'Gestiona los planes, rutinas y progreso de tus clientes. Tus propios entrenamientos no cambian.',
    becomeTrainer: 'Hacerme entrenador',
    enabling: 'Activando…',
    loadingProfile: 'Cargando perfil…',
    enableFailed: 'No se pudo activar el modo entrenador',
    language: 'Idioma',
    theme: 'Tema',
    themes: { dark: 'Oscuro', light: 'Claro', system: 'Sistema' },
  },
}
