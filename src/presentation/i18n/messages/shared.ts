/**
 * Text shared by many screens and by the presentation utils (P25.2). Each messages file holds
 * both languages side by side: `es` is typed against `en`, so a missing key fails `tsc`.
 */
const en = {
  units: {
    reps: (min: number, max?: number | null) => (max != null && max !== min ? `${min}–${max} reps` : `${min} reps`),
    sets: (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`,
    workouts: (n: number) => `${n} workout${n === 1 ? '' : 's'}`,
    exercises: (n: number) => `${n} exercise${n === 1 ? '' : 's'}`,
    routines: (n: number) => `${n} routine${n === 1 ? '' : 's'}`,
  },
  setTypes: {
    normal: { label: 'Normal', description: 'A regular working set' },
    warmup: { label: 'Warm-up', short: 'W', description: "Lighter prep set: doesn't count toward volume or progress" },
    failure: { label: 'Failure', short: 'F', description: 'Taken to failure: no more reps possible' },
    drop: { label: 'Drop set', short: 'D', description: 'Weight dropped right after the previous set, no rest' },
  },
  rpe: {
    10: 'Max effort / 0 RIR — Could not do another rep',
    9.5: 'Near max / 0–1 RIR — Maybe 1 more rep with lighter weight',
    9: 'Very hard / 1 RIR — 1 rep left in the tank',
    8.5: 'Hard / 1–2 RIR — Definitely 1, maybe 2 reps left',
    8: 'Challenging / 2 RIR — 2 reps left in the tank',
    7.5: 'Moderate-hard / 2–3 RIR — Bar speed still snappy',
    7: 'Moderate / 3 RIR — 3 reps left in the tank',
    6: 'Light-moderate / 4+ RIR — Warm-up or speed work',
  } as Record<number, string>,
  feelings: { 1: 'Awful', 2: 'Bad', 3: 'Okay', 4: 'Good', 5: 'Great' } as Record<1 | 2 | 3 | 4 | 5, string>,
  textSizes: { normal: 'Normal', large: 'Large', xlarge: 'Extra large' },
  roster: {
    tabs: { active: 'Active', pending: 'Pending Invites', archived: 'Archived' },
    linkInvite: 'Link invite',
    noWorkoutsYet: 'No workouts yet',
    today: 'Today',
    yesterday: 'Yesterday',
    daysAgo: (n: number) => `${n} days ago`,
  },
  clientDetailTabs: { overview: 'Overview', plans: 'Plans & Routines', history: 'History', progress: 'Progress' },
  author: {
    unknown: 'Unknown author',
    you: 'By you',
    client: 'Self-created',
    trainer: (name: string) => `By ${name}`,
    anotherTrainer: 'Another trainer',
    aTrainer: 'A trainer',
    coachBadge: (name?: string | null) => (name ? `Coach ${name}` : 'Coach'),
  },
  unknownExercise: 'Unknown exercise',
}

const es: typeof en = {
  units: {
    reps: (min, max) => (max != null && max !== min ? `${min}–${max} reps` : `${min} reps`),
    sets: (n) => `${n} ${n === 1 ? 'serie' : 'series'}`,
    workouts: (n) => `${n} ${n === 1 ? 'entrenamiento' : 'entrenamientos'}`,
    exercises: (n) => `${n} ${n === 1 ? 'ejercicio' : 'ejercicios'}`,
    routines: (n) => `${n} ${n === 1 ? 'rutina' : 'rutinas'}`,
  },
  setTypes: {
    normal: { label: 'Normal', description: 'Una serie efectiva normal' },
    warmup: { label: 'Calentamiento', short: 'C', description: 'Serie de preparación más liviana: no cuenta para el volumen ni el progreso' },
    failure: { label: 'Al fallo', short: 'F', description: 'Llevada al fallo: no podías hacer ni una repetición más' },
    drop: { label: 'Drop set', short: 'D', description: 'Bajaste el peso justo después de la serie anterior, sin descanso' },
  },
  rpe: {
    10: 'Esfuerzo máximo / 0 RIR — No podías hacer otra repetición',
    9.5: 'Casi al máximo / 0–1 RIR — Quizás 1 más con menos peso',
    9: 'Muy duro / 1 RIR — Te quedaba 1 repetición',
    8.5: 'Duro / 1–2 RIR — Seguro 1, quizás 2 repeticiones más',
    8: 'Exigente / 2 RIR — Te quedaban 2 repeticiones',
    7.5: 'Moderado-duro / 2–3 RIR — La barra todavía sube rápido',
    7: 'Moderado / 3 RIR — Te quedaban 3 repeticiones',
    6: 'Liviano-moderado / 4+ RIR — Calentamiento o trabajo de velocidad',
  },
  feelings: { 1: 'Fatal', 2: 'Mal', 3: 'Normal', 4: 'Bien', 5: 'Genial' },
  textSizes: { normal: 'Normal', large: 'Grande', xlarge: 'Muy grande' },
  roster: {
    tabs: { active: 'Activos', pending: 'Invitaciones pendientes', archived: 'Archivados' },
    linkInvite: 'Invitación por enlace',
    noWorkoutsYet: 'Sin entrenamientos todavía',
    today: 'Hoy',
    yesterday: 'Ayer',
    daysAgo: (n) => `Hace ${n} días`,
  },
  clientDetailTabs: { overview: 'Resumen', plans: 'Planes y rutinas', history: 'Historial', progress: 'Progreso' },
  author: {
    unknown: 'Autor desconocido',
    you: 'Creado por ti',
    client: 'Creado por el cliente',
    trainer: (name) => `Creado por ${name}`,
    anotherTrainer: 'Otro entrenador',
    aTrainer: 'Un entrenador',
    coachBadge: (name) => (name ? `Entrenador ${name}` : 'Entrenador'),
  },
  unknownExercise: 'Ejercicio desconocido',
}

export const sharedMessages = { en, es }
