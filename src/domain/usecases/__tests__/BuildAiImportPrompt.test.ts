import { describe, it, expect } from 'vitest'
import { buildAiImportPrompt, buildAiImportSkill, PLAN_TEXT_MAX } from '../BuildAiImportPrompt'
import { ParseWorkoutImportJson } from '../ParseWorkoutImportJson'
import type { Exercise } from '../../entities/Exercise'

const catalog: Exercise[] = [
  { id: 'c1', name: 'Barbell Bench Press', nameEs: 'Press de banca con barra', muscleGroups: ['chest', 'Pecho / Chest'], equipment: 'barbell' },
  { id: 'c2', name: 'Barbell Sumo Squat', nameEs: 'Sentadilla sumo con barra', muscleGroups: ['glutes', 'Glúteos / Glutes'], equipment: 'barbell' },
  { id: 'c3', name: 'Floor Crunch', nameEs: 'Floor Crunch', muscleGroups: ['core'], equipment: 'bodyweight' },
  { id: 'c4', name: 'Seated Leg Curl Machine', muscleGroups: ['hamstrings'], equipment: 'machine' },
]
const custom: Exercise = {
  id: 'u1',
  name: 'Patada en máquina ranita',
  muscleGroups: ['glutes', 'Glúteos / Glutes'],
  equipment: 'machine',
  createdBy: 'coach-1',
}

describe('buildAiImportPrompt (P27.1)', () => {
  it('lists every exercise once, as name · Spanish name · equipment, grouped by muscle group', () => {
    const prompt = buildAiImportPrompt([...catalog, custom])
    expect(prompt).toContain('## Exercise list (5 exercises')
    expect(prompt).toContain('### chest\nBarbell Bench Press · Press de banca con barra · barbell')
    expect(prompt).toContain('### glutes\nBarbell Sumo Squat · Sentadilla sumo con barra · barbell\nPatada en máquina ranita · machine')
    // A Spanish name equal to the English one isn't repeated
    expect(prompt).toContain('\nFloor Crunch · bodyweight')
    // Names rather than ids, to save tokens
    expect(prompt).not.toContain('c1')
  })

  it("includes the user's own custom exercises, and a custom one wins over a catalog namesake", () => {
    const namesake: Exercise = { ...custom, id: 'u2', name: 'Floor Crunch', equipment: 'other' }
    const prompt = buildAiImportPrompt([...catalog, custom, namesake])
    expect(prompt).toContain('Patada en máquina ranita')
    expect(prompt).toContain('Floor Crunch · other')
    expect(prompt).not.toContain('Floor Crunch · bodyweight')
  })

  it('gives the rules the import relies on', () => {
    const prompt = buildAiImportPrompt(catalog)
    expect(prompt).toMatch(/copy its name exactly/i)
    expect(prompt).toMatch(/Keep the coach's language/)
    expect(prompt).toMatch(/same `superset` label/)
    expect(prompt).toMatch(/number of rounds/)
    expect(prompt).toMatch(/Never drop an instruction/)
    expect(prompt).toMatch(/`notes`/)
    expect(prompt).toMatch(/\{ "routines": \[ \.\.\. \] \}/)
    expect(prompt).toMatch(/Output raw JSON only/)
    expect(prompt).toContain('2000 characters')
    expect(prompt).toMatch(/`durationSeconds` \(30″ is 30, 1 min is 60, at most 86400\)/)
  })

  it("has an example that imports cleanly with the prompt's own exercise list", () => {
    const prompt = buildAiImportPrompt(catalog)
    const example = prompt.match(/## Example\n```json\n([\s\S]*?)\n```/)?.[1]
    expect(example).toBeTruthy()
    const result = new ParseWorkoutImportJson().execute(example!, catalog)
    expect(result.errors).toEqual([])
    expect(result.warnings).toEqual([])
    expect(result.routines[0]?.exercises.map((e) => e.notes)).toEqual([
      'Libre o en multi. 5–10 kg por lado, sumando 2,5–5 kg por serie.',
      null,
      '5–8 lingotes',
    ])
    expect(result.routines[0]?.exercises.map((e) => e.targetSeconds)).toEqual([null, 30, null])
  })
})

describe('buildAiImportPrompt with the plan inside (P41.1)', () => {
  const plan = 'Lunes: sentadilla sumo 3x12, curl femoral 4x10-12'

  it('ends with the plan between markers, so the AI can answer right away', () => {
    const prompt = buildAiImportPrompt(catalog, `  ${plan}\n `)
    expect(prompt).toMatch(/training plan at the end of this message/)
    expect(prompt).toContain(`<<<PLAN\n${plan}\nPLAN>>>`)
    expect(prompt.trimEnd().endsWith('Reply now with the JSON only.')).toBe(true)
    // After the rules and the exercise list
    expect(prompt.indexOf('<<<PLAN')).toBeGreaterThan(prompt.indexOf('## Exercise list'))
  })

  it('without a plan (or a blank one) is the prompt the coach completes in the chat', () => {
    expect(buildAiImportPrompt(catalog, '   ')).toBe(buildAiImportPrompt(catalog))
    expect(buildAiImportPrompt(catalog)).not.toContain('<<<PLAN')
    expect(buildAiImportPrompt(catalog)).toMatch(/the training plan I give you/)
  })

  it(`keeps at most ${PLAN_TEXT_MAX} characters of the plan`, () => {
    const prompt = buildAiImportPrompt(catalog, 'x'.repeat(PLAN_TEXT_MAX + 50))
    expect(prompt).toContain(`<<<PLAN\n${'x'.repeat(PLAN_TEXT_MAX)}\nPLAN>>>`)
  })

  it('names the plan notation that has no field of its own (P41.1 review)', () => {
    const prompt = buildAiImportPrompt(catalog)
    expect(prompt).toMatch(/never text like "AMRAP"/)
    expect(prompt).toMatch(/pyramid \(12-10-8\) is `repsMin: 8, repsMax: 12`/)
    expect(prompt).toMatch(/Warm-up sets are not counted in `sets`/)
    expect(prompt).toMatch(/RPE or RIR/)
    expect(prompt).toMatch(/at most 86400/)
    expect(prompt).toMatch(/the coach's own name when you add custom/)
  })

  it('documents only fields the import reads: JSON using every one of them imports cleanly', () => {
    const everyField = {
      routines: [
        {
          name: 'Día 1',
          notes: 'Descanso 90″',
          exercises: [
            { exerciseName: 'Barbell Bench Press', sets: 4, repsMin: 8, repsMax: 12, superset: 'A', notes: 'RIR 2' },
            { exerciseName: 'Seated Leg Curl Machine', sets: 4, repsMin: 10, superset: 'A' },
            { exerciseName: 'Floor Crunch', sets: 3, durationSeconds: 45 },
            { exerciseName: 'Hip thrust con banda', sets: 3, repsMin: 15, custom: { muscleGroup: 'glutes', equipment: 'band' } },
          ],
        },
        { name: 'Día 2', exercises: [{ exerciseName: 'Press de banca con barra', sets: 3, repsMin: 1, notes: 'To failure' }] },
      ],
    }
    const format = buildAiImportPrompt(catalog).match(/## JSON format\n.*\n```\n([\s\S]*?)\n```/)?.[1] ?? ''
    const documented = new Set([...format.matchAll(/"(\w+)":/g)].map((m) => m[1]))
    const used = new Set([
      ...Object.keys(everyField),
      ...everyField.routines.flatMap((r) => [...Object.keys(r), ...r.exercises.flatMap((e) => Object.keys(e))]),
    ])
    expect([...used].sort()).toEqual([...documented].sort())

    const result = new ParseWorkoutImportJson().execute(JSON.stringify(everyField), catalog)
    expect(result.errors).toEqual([])
    expect(result.routines).toHaveLength(2)
    const [bench, curl, crunch, hipThrust] = result.routines[0]!.exercises
    expect(bench).toMatchObject({ repsMin: 8, repsMax: 12, notes: 'RIR 2', supersetGroup: 1 })
    expect(curl?.supersetGroup).toBe(1)
    expect(crunch?.targetSeconds).toBe(45)
    expect(hipThrust).toMatchObject({ exerciseId: null, custom: { muscleGroup: 'glutes', equipment: 'band', problems: [] } })
    expect(result.routines[1]?.exercises[0]?.exerciseId).toBe('c1')
  })
})

describe('buildAiImportSkill (P27.1)', () => {
  it('is the same prompt with a how-to-load header and the date of its exercise list', () => {
    const skill = buildAiImportSkill([...catalog, custom], new Date('2026-12-10T12:00:00Z'))
    expect(skill).toContain(buildAiImportPrompt([...catalog, custom]))
    expect(skill).toMatch(/Claude: create a Project/)
    expect(skill).toMatch(/ChatGPT: create a GPT/)
    expect(skill).toMatch(/Gemini: create a Gem/)
    expect(skill).toContain('Exercise list taken on 2026-12-10')
  })
})
