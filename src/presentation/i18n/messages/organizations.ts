/** Training centers (Epic 36): gyms as organisations. */
const en = {
  gym: {
    sectionTitle: 'Gym',
    createTitle: 'Create your gym',
    createBody: 'Set up your training center on Reptor. Next you will invite your coaches and members.',
    nameLabel: 'Gym name',
    namePlaceholder: 'e.g. Iron Gym',
    create: 'Create gym',
    creating: 'Creating…',
    roles: { owner: 'Owner', coach: 'Coach', member: 'Member' },
  },
  gymAdmin: {
    canCreate: 'Can create a gym.',
    cannotCreate: "Can't create a gym.",
    owns: (name: string) => `Owns ${name}.`,
    allow: 'Allow to create a gym',
    remove: 'Remove gym permission',
  },
}

const es: typeof en = {
  gym: {
    sectionTitle: 'Gimnasio',
    createTitle: 'Crea tu gimnasio',
    createBody: 'Configura tu centro de entrenamiento en Reptor. Después invitarás a tus entrenadores y socios.',
    nameLabel: 'Nombre del gimnasio',
    namePlaceholder: 'p. ej. Iron Gym',
    create: 'Crear gimnasio',
    creating: 'Creando…',
    roles: { owner: 'Dueño', coach: 'Entrenador', member: 'Socio' },
  },
  gymAdmin: {
    canCreate: 'Puede crear un gimnasio.',
    cannotCreate: 'No puede crear un gimnasio.',
    owns: (name: string) => `Es dueño de ${name}.`,
    allow: 'Permitir crear un gimnasio',
    remove: 'Quitar permiso de gimnasio',
  },
}

export const organizationMessages = { en, es }
