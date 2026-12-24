/**
 * Client payments for coaches (Epic 42). P42.1: the coach's payment settings and each client's
 * monthly fee.
 */
const enOrdinal = (n: number) => {
  const teen = n % 100 >= 11 && n % 100 <= 13
  const suffix = teen ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'
  return `${n}${suffix}`
}

const en = {
  payments: {
    title: 'Payments',
    subtitle: 'How your clients pay you, and what each one pays.',
    loading: 'Loading payments…',
    settingsTitle: 'Payment settings',
    settingsHint: 'Only you see this for now. Soon your clients will see your payment details next to what they owe.',
    currency: 'Currency',
    alias: 'Alias, CBU or CVU',
    aliasPlaceholder: 'e.g. juan.coach.mp',
    holder: 'Account holder',
    holderPlaceholder: 'Name on the account',
    instructions: 'Other instructions',
    instructionsPlaceholder: 'e.g. Cash at the gym also works',
    defaultFee: 'Default monthly fee',
    defaultFeeHint: 'Used for every client without a fee of their own. Leave it empty if each client pays differently.',
    dueDay: 'Due day',
    dueDayHint: 'Day of the month payments are due (1 to 28, so every month has it).',
    graceDays: 'Grace days',
    graceDaysHint: 'Days after the due day before a payment counts as late.',
    saveSettings: 'Save settings',
    saved: 'Saved',
    feesTitle: 'Client fees',
    feesHint: 'Open a client to set or change their fee.',
    feesEmpty: 'No current clients yet.',
    setFee: 'Set fee',
    changeFee: 'Change',
  },
  feeStatus: {
    none: 'No fee',
    paused: 'Paused',
    active: (amount: string, day: number) => `${amount} a month, due on the ${enOrdinal(day)}`,
  },
  clientFee: {
    title: 'Monthly fee',
    noFee: 'No fee yet. Set what this client pays you each month.',
    amount: 'Amount',
    amountDefault: (amount: string) => `Your default: ${amount}`,
    amountNoDefault: 'Enter an amount',
    amountHint: 'Leave it empty to use your default fee.',
    amountNeeded: 'You have no default fee yet: enter an amount, or set a default in Payment settings.',
    dueDay: 'Due day',
    dueDayDefault: (day: number) => `Your default (the ${enOrdinal(day)})`,
    startMonth: 'First month charged',
    paused: 'Pause this fee',
    pausedHint: 'Nothing is charged while it\'s paused, for example while they\'re on holiday.',
    save: 'Save fee',
    remove: 'Remove fee',
    saved: 'Saved',
    archived: 'This client has left, so their fee can\'t be changed. You can still remove it.',
    settingsLink: 'Payment settings',
  },
}

export type PaymentMessages = typeof en

const es: PaymentMessages = {
  payments: {
    title: 'Pagos',
    subtitle: 'Cómo te pagan tus clientes y cuánto paga cada uno.',
    loading: 'Cargando pagos…',
    settingsTitle: 'Datos de cobro',
    settingsHint: 'Por ahora solo tú lo ves. Pronto tus clientes verán tus datos de pago junto a lo que deben.',
    currency: 'Moneda',
    alias: 'Alias, CBU o CVU',
    aliasPlaceholder: 'p. ej. juan.coach.mp',
    holder: 'Titular',
    holderPlaceholder: 'Nombre del titular de la cuenta',
    instructions: 'Otras indicaciones',
    instructionsPlaceholder: 'p. ej. También acepto efectivo en el gimnasio',
    defaultFee: 'Cuota mensual por defecto',
    defaultFeeHint: 'Se usa para cada cliente sin cuota propia. Déjala vacía si cada cliente paga distinto.',
    dueDay: 'Día de vencimiento',
    dueDayHint: 'Día del mes en que vence el pago (del 1 al 28, para que exista en todos los meses).',
    graceDays: 'Días de gracia',
    graceDaysHint: 'Días después del vencimiento antes de que el pago cuente como atrasado.',
    saveSettings: 'Guardar datos',
    saved: 'Guardado',
    feesTitle: 'Cuotas de los clientes',
    feesHint: 'Abre un cliente para fijar o cambiar su cuota.',
    feesEmpty: 'Todavía no tienes clientes actuales.',
    setFee: 'Fijar cuota',
    changeFee: 'Cambiar',
  },
  feeStatus: {
    none: 'Sin cuota',
    paused: 'Pausada',
    active: (amount: string, day: number) => `${amount} por mes, vence el día ${day}`,
  },
  clientFee: {
    title: 'Cuota mensual',
    noFee: 'Todavía no tiene cuota. Fija lo que este cliente te paga cada mes.',
    amount: 'Monto',
    amountDefault: (amount: string) => `Tu cuota por defecto: ${amount}`,
    amountNoDefault: 'Ingresa un monto',
    amountHint: 'Déjala vacía para usar tu cuota por defecto.',
    amountNeeded: 'Todavía no tienes cuota por defecto: ingresa un monto o fija una en Datos de cobro.',
    dueDay: 'Día de vencimiento',
    dueDayDefault: (day: number) => `Tu día por defecto (el ${day})`,
    startMonth: 'Primer mes que se cobra',
    paused: 'Pausar esta cuota',
    pausedHint: 'No se cobra nada mientras está pausada, por ejemplo durante unas vacaciones.',
    save: 'Guardar cuota',
    remove: 'Quitar cuota',
    saved: 'Guardado',
    archived: 'Este cliente se fue, así que su cuota no se puede cambiar. Aún puedes quitarla.',
    settingsLink: 'Datos de cobro',
  },
}

export const paymentMessages = { en, es }
