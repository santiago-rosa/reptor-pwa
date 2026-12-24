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
import { coachAccessMessages } from '../messages/coachAccess'
import { organizationMessages } from '../messages/organizations'
import { orgChartMessages } from '../messages/orgChart'
import { paymentMessages } from '../messages/payments'

/** Spanish (P25.1). Neutral Latin American Spanish, addressing the user as "tú". */
export const es: Dictionary = {
  ...adminMessages.es,
  ...legalMessages.es,
  ...supportMessages.es,
  ...coachAccessMessages.es,
  ...organizationMessages.es,
  ...orgChartMessages.es,
  ...paymentMessages.es,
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
    payments: 'Pagos',
    athlete: 'Atleta',
    trainerBadge: 'Entrenador',
    modeSwitch: 'Modo',
    modeSwitchCurrent: (mode: string) => `Modo: ${mode}. Cambiar de modo`,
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
    loadingProfile: 'Cargando perfil…',
    language: 'Idioma',
    theme: 'Tema',
    themes: { dark: 'Oscuro', light: 'Claro', system: 'Sistema' },
  },
}
