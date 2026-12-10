/**
 * Epic 27's golden fixture: a real coach's plan as sent by WhatsApp, and the v2 JSON the prompt
 * kit (BuildAiImportPrompt) should turn it into, checked by hand against the plan.
 * Exercise names are real catalog names (supabase/seed.sql), except the "ranita" kickback, which
 * the catalog doesn't have: it comes with a `custom` hint and is created at import (P27.2).
 * P27.3 replaces the timed abs' `repsMin: 1` placeholder with seconds.
 */

export const REFERENCE_PLAN_TEXT = `Piernas fino: femorales y glúteos [Miércoles]
Circuito 1 × 3: sentadilla libre o en multi, pies sumo, 5–10 kg por lado sumando 2,5–5 kg por serie, 12 reps · abdomen 30″ crunch + 30″ codo cruzado con rodilla alternada + 30″ tijeras
Circuito 2 × 3: peso muerto sumo barra corta 12 × 10 kg por lado · apertura lateral polea baja 3–5 lingotes, 12 por pierna
Circuito 3 × 3: patada a una pierna (en la de ranita) 50–80 kg, 10 por lado · sillón/camilla femoral 5–8 lingotes, 12 reps
Circuito 4 × 3: subidas al cajón con mancuerna 10–13 kg, 10 por lado · pantorrillas × 15`

export const RANITA_KICKBACK = 'Patada a una pierna en máquina ranita'

export const REFERENCE_PLAN_EXERCISES = [
  { name: 'Barbell Sumo Squat', nameEs: 'Sentadilla sumo con barra', muscleGroups: ['glutes', 'Glúteos / Glutes'], equipment: 'barbell' },
  { name: 'Floor Crunch', nameEs: 'Encogimientos abdominales (Crunch) en el suelo', muscleGroups: ['core', 'Abdomen y Core / Abs & Core'], equipment: 'bodyweight' },
  { name: 'Bicycle Crunch', nameEs: 'Crunch bicicleta', muscleGroups: ['core', 'Abdomen y Core / Abs & Core'], equipment: 'bodyweight' },
  { name: 'Scissor Kicks', nameEs: 'Patadas en tijera abdominales', muscleGroups: ['core', 'Abdomen y Core / Abs & Core'], equipment: 'bodyweight' },
  { name: 'Sumo Deadlift', nameEs: 'Peso muerto sumo', muscleGroups: ['back', 'Espalda / Back'], equipment: 'barbell' },
  { name: 'Standing Cable Hip Abduction', nameEs: 'Abducción de cadera de pie en polea', muscleGroups: ['glutes', 'Glúteos / Glutes'], equipment: 'cable' },
  { name: 'Seated Leg Curl Machine', nameEs: 'Curl femoral sentado en máquina', muscleGroups: ['hamstrings', 'Isquiotibiales / Hamstrings'], equipment: 'machine' },
  { name: 'Step-Up (Dumbbells)', nameEs: 'Subidas al cajón (Step-ups) con mancuernas', muscleGroups: ['quadriceps', 'Cuádriceps / Quadriceps'], equipment: 'dumbbell' },
  { name: 'Bodyweight Standing Calf Raise', nameEs: 'Elevación de talones con peso corporal', muscleGroups: ['calves', 'Pantorrillas / Calves'], equipment: 'bodyweight' },
] as const

export const REFERENCE_PLAN_V2_JSON = {
  routines: [
    {
      name: 'Piernas fino: femorales y glúteos [Miércoles]',
      exercises: [
        {
          exerciseName: 'Sentadilla sumo con barra',
          sets: 3,
          repsMin: 12,
          superset: '1',
          notes: 'Libre o en multi, pies sumo. 5–10 kg por lado, sumando 2,5–5 kg por serie.',
        },
        { exerciseName: 'Floor Crunch', sets: 3, repsMin: 1, superset: '1', notes: '30″ crunch' },
        { exerciseName: 'Bicycle Crunch', sets: 3, repsMin: 1, superset: '1', notes: '30″ codo cruzado con rodilla alternada' },
        { exerciseName: 'Scissor Kicks', sets: 3, repsMin: 1, superset: '1', notes: '30″ tijeras' },
        { exerciseName: 'Peso muerto sumo', sets: 3, repsMin: 12, superset: '2', notes: 'Barra corta, 10 kg por lado.' },
        {
          exerciseName: 'Standing Cable Hip Abduction',
          sets: 3,
          repsMin: 12,
          superset: '2',
          notes: 'Apertura lateral en polea baja, 3–5 lingotes. 12 por pierna.',
        },
        {
          exerciseName: RANITA_KICKBACK,
          sets: 3,
          repsMin: 10,
          superset: '3',
          custom: { muscleGroup: 'glutes', equipment: 'machine' },
          notes: '50–80 kg. 10 por lado.',
        },
        { exerciseName: 'Seated Leg Curl Machine', sets: 3, repsMin: 12, superset: '3', notes: 'Sillón o camilla femoral, 5–8 lingotes.' },
        { exerciseName: 'Step-Up (Dumbbells)', sets: 3, repsMin: 10, superset: '4', notes: 'Mancuerna de 10–13 kg. 10 por lado.' },
        { exerciseName: 'Bodyweight Standing Calf Raise', sets: 3, repsMin: 15, superset: '4' },
      ],
    },
  ],
}
