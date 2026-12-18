/** Routine library, plans, routine builder, exercise picker (P25.2). */
const en = {
  library: {
    title: 'Routines',
    subtitle: 'Choose or create a workout routine',
    import: 'Import',
    addPlan: '+ Plan',
    new: 'New',
    quickStart: 'Quick Start',
    quickStartBody: 'Start an empty session without a routine',
    startEmpty: 'Start Empty',
    emptyTitle: 'No routines yet',
    emptyBody: 'Create your first routine to start tracking your sets and reps.',
    createRoutine: 'Create Routine',
    plans: 'Plans',
    newPlan: '+ New Plan',
    individualRoutines: 'Individual Routines',
    myRoutines: 'My Routines',
    deletePlanTitle: 'Delete Plan Folder',
    deletePlanBody: (name: string) => `Are you sure you want to delete "${name}"? Routines inside will become individual routines.`,
  },
  routineCard: {
    summary: (exercises: number, sets: number) =>
      `${exercises} ${exercises === 1 ? 'exercise' : 'exercises'} · ${sets} ${sets === 1 ? 'set' : 'sets'}`,
    menu: 'Routine menu',
  },
  routineMenu: {
    options: 'Routine options',
    deleteConfirm: 'Are you sure you want to delete this routine? This action cannot be undone.',
    confirmDelete: 'Confirm Delete',
    edit: 'Edit Routine',
    removeFromPlan: 'Remove from Plan',
    moveToPlan: 'Move to Plan',
    delete: 'Delete Routine',
  },
  planFolder: {
    menu: 'Plan menu',
    toggle: 'Toggle folder',
    empty: 'No routines in this folder yet',
    routineCount: (n: number) => (n === 1 ? '1 routine' : `${n} routines`),
  },
  planModal: {
    renameTitle: 'Rename Plan',
    newTitle: 'New Plan Folder',
    renameBody: 'Update the name of this folder',
    newBody: 'Group your routines into a dedicated split or program',
    folderName: 'Folder Name',
    placeholder: 'e.g. Upper / Lower Split',
  },
  assignPlan: {
    title: 'Move to Plan',
    choose: (name: string) => `Choose a plan folder for "${name}"`,
    noPlan: 'No Plan (Individual Routine)',
    createNew: '+ Create New Plan Folder',
  },
}

const es: typeof en = {
  library: {
    title: 'Rutinas',
    subtitle: 'Elige o crea una rutina de entrenamiento',
    import: 'Importar',
    addPlan: '+ Plan',
    new: 'Nueva',
    quickStart: 'Inicio rápido',
    quickStartBody: 'Empieza un entrenamiento vacío, sin rutina',
    startEmpty: 'Empezar vacío',
    emptyTitle: 'Todavía no tienes rutinas',
    emptyBody: 'Crea tu primera rutina para empezar a registrar tus series y repeticiones.',
    createRoutine: 'Crear rutina',
    plans: 'Planes',
    newPlan: '+ Nuevo plan',
    individualRoutines: 'Rutinas sueltas',
    myRoutines: 'Mis rutinas',
    deletePlanTitle: 'Eliminar carpeta del plan',
    deletePlanBody: (name) => `¿Seguro que quieres eliminar "${name}"? Sus rutinas pasarán a ser rutinas sueltas.`,
  },
  routineCard: {
    summary: (exercises, sets) =>
      `${exercises} ${exercises === 1 ? 'ejercicio' : 'ejercicios'} · ${sets} ${sets === 1 ? 'serie' : 'series'}`,
    menu: 'Menú de la rutina',
  },
  routineMenu: {
    options: 'Opciones de la rutina',
    deleteConfirm: '¿Seguro que quieres eliminar esta rutina? No se puede deshacer.',
    confirmDelete: 'Sí, eliminar',
    edit: 'Editar rutina',
    removeFromPlan: 'Quitar del plan',
    moveToPlan: 'Mover a un plan',
    delete: 'Eliminar rutina',
  },
  planFolder: {
    menu: 'Menú del plan',
    toggle: 'Abrir o cerrar carpeta',
    empty: 'Todavía no hay rutinas en esta carpeta',
    routineCount: (n) => (n === 1 ? '1 rutina' : `${n} rutinas`),
  },
  planModal: {
    renameTitle: 'Renombrar plan',
    newTitle: 'Nueva carpeta de plan',
    renameBody: 'Cambia el nombre de esta carpeta',
    newBody: 'Agrupa tus rutinas en una división o un programa',
    folderName: 'Nombre de la carpeta',
    placeholder: 'p. ej. Torso / Pierna',
  },
  assignPlan: {
    title: 'Mover a un plan',
    choose: (name) => `Elige una carpeta de plan para "${name}"`,
    noPlan: 'Sin plan (rutina suelta)',
    createNew: '+ Crear nueva carpeta de plan',
  },
}

export const routineMessages = { en, es }
