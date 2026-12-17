/** Training centers (Epic 36): gyms as organisations. Only the app admin creates them. */
const en = {
  gym: {
    sectionTitle: 'Gym',
    roles: { owner: 'Owner', coach: 'Coach', member: 'Member' },
  },
  adminGyms: {
    nav: 'Gyms',
    title: 'Gyms',
    subtitle: 'Create gyms and link each one to its owner.',
    createTitle: 'New gym',
    nameLabel: 'Gym name',
    namePlaceholder: 'e.g. Iron Gym',
    ownerLabel: "Owner's email (optional)",
    ownerPlaceholder: 'owner@example.com',
    ownerHint: 'The owner must have signed in to Reptor once. You can link them later.',
    create: 'Create gym',
    creating: 'Creating…',
    count: (n: number) => (n === 1 ? '1 gym' : `${n} gyms`),
    noGyms: 'No gyms yet',
    columns: { name: 'Gym', owner: 'Owner', coaches: 'Coaches', members: 'Members', createdAt: 'Created' },
    noOwner: 'No owner yet',
    linkOwner: 'Link owner',
    changeOwner: 'Change owner',
    newOwnerLabel: "New owner's email",
    save: 'Save',
    changeHint: 'The current owner stays in the gym as a coach.',
  },
}

const es: typeof en = {
  gym: {
    sectionTitle: 'Gimnasio',
    roles: { owner: 'Dueño', coach: 'Entrenador', member: 'Socio' },
  },
  adminGyms: {
    nav: 'Gimnasios',
    title: 'Gimnasios',
    subtitle: 'Crea gimnasios y vincula cada uno con su dueño.',
    createTitle: 'Nuevo gimnasio',
    nameLabel: 'Nombre del gimnasio',
    namePlaceholder: 'p. ej. Iron Gym',
    ownerLabel: 'Correo del dueño (opcional)',
    ownerPlaceholder: 'dueno@ejemplo.com',
    ownerHint: 'El dueño debe haber iniciado sesión en Reptor una vez. Puedes vincularlo después.',
    create: 'Crear gimnasio',
    creating: 'Creando…',
    count: (n: number) => (n === 1 ? '1 gimnasio' : `${n} gimnasios`),
    noGyms: 'Todavía no hay gimnasios',
    columns: { name: 'Gimnasio', owner: 'Dueño', coaches: 'Entrenadores', members: 'Socios', createdAt: 'Creado' },
    noOwner: 'Sin dueño todavía',
    linkOwner: 'Vincular dueño',
    changeOwner: 'Cambiar dueño',
    newOwnerLabel: 'Correo del nuevo dueño',
    save: 'Guardar',
    changeHint: 'El dueño actual sigue en el gimnasio como entrenador.',
  },
}

export const organizationMessages = { en, es }
