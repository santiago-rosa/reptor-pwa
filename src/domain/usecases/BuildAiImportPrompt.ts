import { EQUIPMENT_OPTIONS, MUSCLE_GROUP_OPTIONS, type Exercise } from '../entities/Exercise'
import { DURATION_SECONDS_MAX, ROUTINE_NOTES_MAX } from '../entities/Routine'

/**
 * The prompt kit (P27.1): one self-contained prompt a coach pastes into their own AI chat, so the AI
 * returns JSON that ParseWorkoutImportJson imports with nothing lost. Since P41.1 the coach can paste
 * the plan's text in the app first, and the prompt carries it, so one paste in a new chat is enough.
 * It carries the user's pickable exercise list (catalog + own custom), so the AI matches names
 * exactly instead of relying on fuzzy matching. Keep the rules in step with the parser.
 */

export const AI_IMPORT_SKILL_FILENAME = 'reptor-plan-import-skill.md'

/** Longest plan text the app puts into the prompt (P41.1): far above a real plan, well within a chat */
export const PLAN_TEXT_MAX = 20000

const RULES = [
  'Use an exercise from the list below whenever one fits, and copy its name exactly as listed (English or Spanish) into `exerciseName`.',
  `If nothing in the list fits, write the coach's own name for the exercise in \`exerciseName\` and add \`"custom": { "muscleGroup": "...", "equipment": "..." }\`. muscleGroup is one of: ${MUSCLE_GROUP_OPTIONS.map((g) => g.value).join(', ')}. equipment is one of: ${EQUIPMENT_OPTIONS.map((e) => e.value).join(', ')}. The app creates it as the coach's own exercise. Don't force a listed exercise that is a different movement.`,
  "Keep the coach's language for routine names and notes. Don't translate them.",
  'Never drop an instruction. Anything without its own field goes into that exercise\'s `notes`: load and progression ("5–10 kg per side, +2.5 kg per set"), RPE or RIR, per side / per leg, machine plates, tempo, rest, technique, drop sets, alternatives ("free or Smith machine"). When in doubt, put it in `notes`.',
  'A circuit, superset or giant set: give its exercises the same `superset` label (for example "1" or "A"), keep them next to each other, and set each one\'s `sets` to the number of rounds. Exercises that aren\'t in a group have no `superset`.',
  'Reps: a single target is `repsMin`; a range like 8–12 is `repsMin: 8, repsMax: 12`. "12 per leg" is `repsMin: 12` with "per leg" in `notes`.',
  'Numbers only in `sets`, `repsMin`, `repsMax` and `durationSeconds`: whole numbers, never text like "AMRAP" or "3+1". A pyramid (12-10-8) is `repsMin: 8, repsMax: 12` with the sequence in `notes`. To failure / AMRAP: `repsMin` is the number the coach expects if they give one, otherwise 1, and `notes` starts with "To failure".',
  'Warm-up sets are not counted in `sets`: describe them in `notes` ("1 warm-up set of 15 with the bar").',
  `Timed work ("30″", "1′", "1 min", planks, holds): give \`durationSeconds\` (30″ is 30, 1 min is 60, at most ${DURATION_SECONDS_MAX}) instead of \`repsMin\`. Per-side holds keep "per side" in \`notes\`.`,
  'Several days or sessions become `{ "routines": [ ... ] }`, one routine per day, in the coach\'s order. Keep the day in the routine name (e.g. "Piernas [Miércoles]"). A note for the whole day goes in the routine\'s `notes`.',
  `Each \`notes\` is at most ${ROUTINE_NOTES_MAX} characters.`,
  'Output raw JSON only: no markdown fences, no comments, no explanation.',
]

const FORMAT = `{
  "routines": [
    {
      "name": "string, required: the day or session name",
      "notes": "string, optional: a note for the whole routine",
      "exercises": [
        {
          "exerciseName": "string, required: a name copied from the exercise list, or the coach's own name when you add custom",
          "sets": "integer >= 1, required (rounds, for a circuit)",
          "repsMin": "integer >= 1, required unless durationSeconds is given: the rep target, or the low end of a range",
          "repsMax": "integer >= repsMin, optional: the high end of a range",
          "durationSeconds": "integer >= 1, optional: seconds per set, for timed work, instead of repsMin",
          "superset": "string, optional: the same label on exercises done as one circuit or superset",
          "custom": "object, optional, only when no listed exercise fits: { muscleGroup, equipment }",
          "notes": "string, optional: the coach's cue (load, progression, per side, alternatives...)"
        }
      ]
    }
  ]
}`

const EXAMPLE = {
  routines: [
    {
      name: 'Piernas [Miércoles]',
      exercises: [
        {
          exerciseName: 'Barbell Sumo Squat',
          sets: 3,
          repsMin: 12,
          superset: '1',
          notes: 'Libre o en multi. 5–10 kg por lado, sumando 2,5–5 kg por serie.',
        },
        { exerciseName: 'Floor Crunch', sets: 3, durationSeconds: 30, superset: '1' },
        { exerciseName: 'Seated Leg Curl Machine', sets: 4, repsMin: 10, repsMax: 12, notes: '5–8 lingotes' },
      ],
    },
  ],
}

/** "Barbell Bench Press · Press de banca con barra · barbell": one compact line per exercise */
function exerciseLine(ex: Exercise): string {
  const parts = [ex.name.trim()]
  const es = ex.nameEs?.trim()
  if (es && es.toLowerCase() !== ex.name.trim().toLowerCase()) parts.push(es)
  if (ex.equipment) parts.push(ex.equipment)
  return parts.join(' · ')
}

/** The exercise list, grouped by its first muscle group (a slug, as in `custom`), so each group is written once */
function exerciseList(exercises: Exercise[]): string {
  const groups = new Map<string, Exercise[]>()
  for (const ex of exercises) {
    const group = ex.muscleGroups[0]?.trim() || 'other'
    const list = groups.get(group) ?? []
    list.push(ex)
    groups.set(group, list)
  }
  return [...groups.keys()]
    .sort((a, b) => a.localeCompare(b))
    .map((group) => {
      const lines = (groups.get(group) ?? [])
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(exerciseLine)
      return [`### ${group}`, ...lines].join('\n')
    })
    .join('\n\n')
}

/** Drop exact duplicate names (a custom exercise wins, as in the parser's exact-name match) */
function uniqueByName(exercises: Exercise[]): Exercise[] {
  const byName = new Map<string, Exercise>()
  for (const ex of exercises) {
    const key = ex.name.trim().toLowerCase()
    const existing = byName.get(key)
    if (!existing || (!existing.createdBy && ex.createdBy)) byName.set(key, ex)
  }
  return [...byName.values()]
}

/** The plan as the coach pasted it, between markers, so the AI tells it apart from the instructions */
function planSection(planText: string): string[] {
  return [
    '## The plan to convert',
    'Everything between the markers is the coach\'s plan. Convert it following the rules above.',
    '<<<PLAN',
    planText,
    'PLAN>>>',
    '',
    'Reply now with the JSON only.',
    '',
  ]
}

/**
 * The prompt for one-off use ("Copy prompt for your AI"). With `planText` (P41.1) the plan goes at
 * the end, so the AI can answer right away; without it the coach adds the plan in the chat.
 */
export function buildAiImportPrompt(exercises: Exercise[], planText?: string): string {
  const list = uniqueByName(exercises)
  const plan = planText?.trim().slice(0, PLAN_TEXT_MAX) ?? ''
  const intro = plan
    ? "Convert the training plan at the end of this message (any language, any format: a WhatsApp message, notes, a spreadsheet) into JSON for the Reptor app's import. Reply with the JSON only."
    : "Convert the training plan I give you (any language, any format: a WhatsApp message, notes, a spreadsheet) into JSON for the Reptor app's import. Reply with the JSON only."
  return [
    '# Reptor: turn a coach\'s plan into importable JSON',
    '',
    intro,
    '',
    '## Rules',
    ...RULES.map((rule, i) => `${i + 1}. ${rule}`),
    '',
    '## JSON format',
    'A single routine may also be sent as `{ "name", "notes", "exercises" }` without the `routines` wrapper.',
    '```',
    FORMAT,
    '```',
    '',
    '## Example',
    '```json',
    JSON.stringify(EXAMPLE, null, 2),
    '```',
    '',
    `## Exercise list (${list.length} exercises: name · Spanish name · equipment, grouped by muscle group)`,
    exerciseList(list),
    '',
    ...(plan ? planSection(plan) : []),
  ].join('\n')
}

/**
 * The same prompt as a skill file a coach loads once into a Claude Project, a ChatGPT GPT or a
 * Gemini Gem ("Download skill"), with how to load it and when its exercise list was taken.
 */
export const defaultSkillHeader = (date: string): string[] => [
  'Reptor plan import skill. Load it once into your AI, then paste a client\'s plan into a chat:',
  '- Claude: create a Project and add this file to its knowledge (or paste it into the instructions).',
  '- ChatGPT: create a GPT and paste this file into its instructions (or upload it as knowledge).',
  '- Gemini: create a Gem and paste this file into its instructions.',
  `Exercise list taken on ${date}. Exercises you add later aren't in it: download the skill again to refresh it.`,
]

/**
 * `header` is the how-to-load note the coach reads, in the app language (P25.2). The prompt
 * itself stays in English: it's written for the AI, which reads a plan in any language.
 */
export function buildAiImportSkill(
  exercises: Exercise[],
  generatedAt: Date,
  header: (date: string) => string[] = defaultSkillHeader
): string {
  const date = generatedAt.toISOString().slice(0, 10)
  return [
    '<!--',
    ...header(date),
    '-->',
    '',
    buildAiImportPrompt(exercises),
  ].join('\n')
}
