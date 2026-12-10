import { describe, it, expect } from 'vitest'
import { buildAiImportPrompt, buildAiImportSkill } from '../BuildAiImportPrompt'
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
    expect(prompt).toMatch(/`durationSeconds` \(30″ is 30, 1 min is 60\)/)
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
