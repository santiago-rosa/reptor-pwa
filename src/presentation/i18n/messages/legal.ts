/**
 * Privacy policy and terms (P34.2). Plain language for a free beta, not legal boilerplate.
 * Keep both languages saying the same thing, and bump `lastUpdated` when the content changes.
 */
export interface LegalSection {
  title: string
  body: string[]
}

const en = {
  legal: {
    linkLabel: 'Privacy & terms',
    pageTitle: 'Privacy and terms',
    lastUpdated: 'Last updated: December 29, 2026',
    intro:
      'Reptor is a workout tracking app for coaches and their clients, offered as a free beta. This page explains, in plain words, what we store, who can see it, and the rules for using the app.',
    privacyTitle: 'Privacy',
    privacy: [
      {
        title: 'What we store',
        body: [
          'Your account: your email and your name, from Google or from the email you signed up with.',
          'What you create in the app: plans, routines and exercises, the workouts you log (sets, weights, reps, effort, times, notes and how the session felt), and your coaching links.',
          'If you coach: your clients list, the plans you write for them, and your notes and feedback on their workouts.',
          "Payments between a coach and their clients, if the coach uses them: each client's fee, what they owe, the payments the coach records and the client's \"I paid\" notices, plus the payment details the coach adds (alias, account holder, instructions). Reptor never moves or holds money.",
        ],
      },
      {
        title: 'Who can see it',
        body: [
          'You see everything in your account.',
          "A coach you accepted sees your plans, workouts, progress and notes while you're linked. You can disconnect a coach at any time from your Profile: they keep read-only access to the workouts you logged before that, like a training record, but see nothing new. To have that record removed too, message us.",
          'You can export your training status (plans, progress and workouts, with their notes) as a file, and so can your coaches with what they see of yours. The file is made on the device. Once someone shares it outside Reptor, for example in an AI chat, that service\'s own rules apply.',
          "To run the beta, Reptor sees each coach's list of clients (name, email, number of workouts and the date of the last one), not the workouts themselves. The people who run Reptor can technically access the database, and only do so to give support or fix a problem.",
          "Payments are private to the coach and that client: the client sees what they owe that coach and the coach's payment details, never the coach's notes on payments; other coaches and Reptor's admin screens don't show them.",
          "We don't sell your data, show ads, or share it with anyone else.",
        ],
      },
      {
        title: 'Services we use',
        body: [
          'Supabase stores the data and handles sign-in (servers in the United States). Cloudflare hosts the app (it serves its files; your data stays in Supabase). Google handles "Continue with Google" and shares your name and email with us.',
        ],
      },
      {
        title: 'On your device',
        body: [
          'The app keeps some data on your phone so it works offline: workouts waiting to sync, your language, theme and text size. There are no advertising or analytics cookies.',
        ],
      },
      {
        title: 'Keeping and deleting your data',
        body: [
          'We keep your data while your account exists. You can delete any workout from your history at any time.',
          'To delete your whole account and its data, message us on WhatsApp from this page. We delete it within 30 days and confirm when it is done.',
        ],
      },
    ] as LegalSection[],
    termsTitle: 'Terms of use',
    terms: [
      {
        title: 'A free beta',
        body: [
          'Reptor is free during the beta and is offered as is: features can change, and there may be bugs. If Reptor becomes paid later, we will tell you in advance, and you will never be charged without agreeing first.',
        ],
      },
      {
        title: 'Training at your own risk',
        body: [
          "Reptor records training; it doesn't give medical advice. Plans come from you or your coach. Check with a health professional before starting a new program, and stop if something hurts.",
        ],
      },
      {
        title: 'Your content',
        body: [
          'What you log is yours. You allow Reptor to store it and to show it to you and to the coaches you choose to share it with.',
          'Coaches are responsible for the advice they give and should only invite people who agreed to be coached.',
        ],
      },
      {
        title: 'Fair use',
        body: [
          "Don't try to access other people's accounts or data, disrupt the service, or use Reptor for anything illegal. We may suspend accounts that do.",
        ],
      },
      {
        title: 'Our responsibility',
        body: [
          "We do our best to keep Reptor working and your data safe, but during the beta we can't guarantee it will always be available or that data can never be lost. As far as the law allows, Reptor isn't liable for injuries from training or for lost data.",
          'If the beta ends, we will tell you in advance and give you a way to get your data.',
        ],
      },
    ] as LegalSection[],
    contactTitle: 'Contact',
    contactBody: 'Questions, problems or a request to delete your account: write to us.',
    contactWhatsApp: 'Message Reptor on WhatsApp',
    contactFallback: 'Reach us through the account that shared Reptor with you.',
    whatsAppGreeting: 'Hi Reptor! ',
  },
}

const es: typeof en = {
  legal: {
    linkLabel: 'Privacidad y términos',
    pageTitle: 'Privacidad y términos',
    lastUpdated: 'Última actualización: 29 de diciembre de 2026',
    intro:
      'Reptor es una app de registro de entrenamientos para entrenadores y sus clientes, ofrecida como beta gratuita. Esta página explica, en palabras simples, qué guardamos, quién puede verlo y las reglas para usar la app.',
    privacyTitle: 'Privacidad',
    privacy: [
      {
        title: 'Qué guardamos',
        body: [
          'Tu cuenta: tu correo y tu nombre, de Google o del correo con el que te registraste.',
          'Lo que creas en la app: planes, rutinas y ejercicios, los entrenamientos que registras (series, pesos, repeticiones, esfuerzo, tiempos, notas y cómo te sentiste) y tus vínculos con entrenadores.',
          'Si entrenas a otros: tu lista de clientes, los planes que les escribes y tus notas y comentarios sobre sus entrenamientos.',
          'Los pagos entre un entrenador y sus clientes, si el entrenador los usa: la cuota de cada cliente, lo que debe, los pagos que registra el entrenador y los avisos de "Ya pagué" del cliente, además de los datos de cobro que carga el entrenador (alias, titular, indicaciones). Reptor nunca mueve ni guarda dinero.',
        ],
      },
      {
        title: 'Quién puede verlo',
        body: [
          'Tú ves todo lo de tu cuenta.',
          'Un entrenador que aceptaste ve tus planes, entrenamientos, progreso y notas mientras estén vinculados. Puedes desconectar a un entrenador cuando quieras desde tu Perfil: conserva acceso de solo lectura a los entrenamientos que registraste antes, como un historial de entrenamiento, pero no ve nada nuevo. Si quieres que también se borre ese historial, escríbenos.',
          'Puedes exportar el estado de tu entrenamiento (planes, progreso y entrenamientos, con sus notas) como archivo, y tus entrenadores también, con lo que ven de ti. El archivo se crea en el dispositivo. Cuando alguien lo comparte fuera de Reptor, por ejemplo en un chat de IA, se aplican las reglas de ese servicio.',
          'Para operar la beta, Reptor ve la lista de clientes de cada entrenador (nombre, correo, cantidad de entrenamientos y la fecha del último), no los entrenamientos en sí. Quienes operan Reptor pueden acceder técnicamente a la base de datos, y solo lo hacen para dar soporte o resolver un problema.',
          'Los pagos son privados entre el entrenador y ese cliente: el cliente ve lo que le debe a ese entrenador y sus datos de cobro, nunca las notas del entrenador sobre los pagos; otros entrenadores y las pantallas de administración de Reptor no los muestran.',
          'No vendemos tus datos, no mostramos publicidad y no los compartimos con nadie más.',
        ],
      },
      {
        title: 'Servicios que usamos',
        body: [
          'Supabase guarda los datos y maneja el inicio de sesión (servidores en Estados Unidos). Cloudflare aloja la app (sirve sus archivos; tus datos quedan en Supabase). Google maneja "Continuar con Google" y nos comparte tu nombre y correo.',
        ],
      },
      {
        title: 'En tu dispositivo',
        body: [
          'La app guarda algunos datos en tu teléfono para funcionar sin conexión: entrenamientos pendientes de sincronizar, tu idioma, tema y tamaño de texto. No hay cookies de publicidad ni de analítica.',
        ],
      },
      {
        title: 'Cuánto tiempo guardamos tus datos y cómo borrarlos',
        body: [
          'Guardamos tus datos mientras exista tu cuenta. Puedes borrar cualquier entrenamiento de tu historial cuando quieras.',
          'Para borrar tu cuenta completa y sus datos, escríbenos por WhatsApp desde esta página. La borramos dentro de 30 días y te confirmamos cuando esté hecho.',
        ],
      },
    ],
    termsTitle: 'Términos de uso',
    terms: [
      {
        title: 'Una beta gratuita',
        body: [
          'Reptor es gratis durante la beta y se ofrece tal cual: las funciones pueden cambiar y puede haber errores. Si más adelante Reptor pasa a ser pago, te avisaremos con anticipación y nunca te cobraremos sin que lo aceptes primero.',
        ],
      },
      {
        title: 'Entrenas bajo tu responsabilidad',
        body: [
          'Reptor registra entrenamientos; no da consejos médicos. Los planes vienen de ti o de tu entrenador. Consulta a un profesional de la salud antes de empezar un programa nuevo, y detente si algo duele.',
        ],
      },
      {
        title: 'Tu contenido',
        body: [
          'Lo que registras es tuyo. Permites que Reptor lo guarde y lo muestre a ti y a los entrenadores con quienes eliges compartirlo.',
          'Los entrenadores son responsables de los consejos que dan y solo deben invitar a personas que aceptaron ser entrenadas.',
        ],
      },
      {
        title: 'Uso justo',
        body: [
          'No intentes acceder a cuentas o datos de otras personas, interrumpir el servicio ni usar Reptor para algo ilegal. Podemos suspender las cuentas que lo hagan.',
        ],
      },
      {
        title: 'Nuestra responsabilidad',
        body: [
          'Hacemos lo posible para que Reptor funcione y tus datos estén seguros, pero durante la beta no podemos garantizar que esté siempre disponible ni que nunca se pierdan datos. En la medida que la ley lo permita, Reptor no es responsable por lesiones al entrenar ni por datos perdidos.',
          'Si la beta termina, te avisaremos con anticipación y te daremos una forma de obtener tus datos.',
        ],
      },
    ],
    contactTitle: 'Contacto',
    contactBody: 'Preguntas, problemas o un pedido para borrar tu cuenta: escríbenos.',
    contactWhatsApp: 'Escribir a Reptor por WhatsApp',
    contactFallback: 'Escríbenos a través de la cuenta que te compartió Reptor.',
    whatsAppGreeting: '¡Hola Reptor! ',
  },
}

export const legalMessages = { en, es }
