import { describe, it, expect } from 'vitest'
import { MatchRank, normalizeSearchText, rankName, searchByName } from '../exerciseSearch'

interface Ex {
  id: string
  name: string
  nameEs?: string
}
const names = (e: Ex) => [e.name, e.nameEs]
const ids = (list: Ex[]) => list.map((e) => e.id)

const catalog: Ex[] = [
  { id: 'incline', name: 'Incline Bench Press', nameEs: 'Press de banca inclinado' },
  { id: 'bench', name: 'Bench Press', nameEs: 'Press de banca' },
  { id: 'benchdb', name: 'Dumbbell Bench Press', nameEs: 'Press de banca con mancuernas' },
  { id: 'lateral', name: 'Lateral Raise', nameEs: 'Elevación lateral' },
  { id: 'pullup', name: 'Pull-Up', nameEs: 'Dominada' },
  { id: 'calf', name: 'Seated Calf Raise', nameEs: 'Elevación de talones sentado' },
]

describe('normalizeSearchText', () => {
  it('ignores case, accents and punctuation', () => {
    expect(normalizeSearchText('  Elevación  LATERAL ')).toBe('elevacion lateral')
    expect(normalizeSearchText('Pull-Up (wide)')).toBe('pull up wide')
    expect(normalizeSearchText('Extensión de tríceps / Ñandú')).toBe('extension de triceps nandu')
  })
})

describe('searchByName', () => {
  it('finds a name from words typed in any order', () => {
    expect(ids(searchByName(catalog, 'press bench incline', names))).toEqual(['incline'])
  })

  it('matches Spanish names, without accents or with them', () => {
    expect(ids(searchByName(catalog, 'elevacion lateral', names))).toEqual(['lateral'])
    expect(ids(searchByName(catalog, 'lateral elevación', names))).toEqual(['lateral'])
    expect(ids(searchByName(catalog, 'banca inclinado', names))).toEqual(['incline'])
  })

  it('requires every word to be in the same name', () => {
    // "dominada" is only in the ES name and "raise" only in EN names: no single name has both
    expect(searchByName(catalog, 'dominada raise', names)).toEqual([])
  })

  it('treats punctuation as a space', () => {
    expect(ids(searchByName(catalog, 'pull up', names))).toEqual(['pullup'])
    expect(ids(searchByName(catalog, 'pull-up', names))).toEqual(['pullup'])
  })

  it('still matches a partly typed word, as before', () => {
    expect(ids(searchByName(catalog, 'inclin', names))).toEqual(['incline'])
    expect(ids(searchByName(catalog, 'ench', names))).toEqual(['incline', 'bench', 'benchdb'])
  })

  it('lists exact, then prefix, then looser matches', () => {
    expect(ids(searchByName(catalog, 'bench press', names))).toEqual(['bench', 'incline', 'benchdb'])
    expect(ids(searchByName(catalog, 'press bench', names))).toEqual(['incline', 'bench', 'benchdb'])
    expect(ids(searchByName(catalog, 'raise', names))).toEqual(['lateral', 'calf'])
  })

  it('ranks an item by its best name, English or Spanish', () => {
    // exact on the ES name of "bench" beats prefixes of the other ES names
    expect(ids(searchByName(catalog, 'press de banca', names))).toEqual(['bench', 'incline', 'benchdb'])
  })

  it('returns everything, in order, for an empty or blank query', () => {
    expect(ids(searchByName(catalog, '', names))).toEqual(ids(catalog))
    expect(ids(searchByName(catalog, '  - ', names))).toEqual(ids(catalog))
  })
})

describe('rankName', () => {
  it.each([
    ['Bench Press', 'bench press', MatchRank.Exact],
    ['Bench Press', 'bench', MatchRank.Prefix],
    ['Incline Bench Press', 'bench press', MatchRank.Phrase],
    ['Incline Bench Press', 'press incline', MatchRank.WordStarts],
    ['Incline Bench Press', 'ench', MatchRank.Anywhere],
    ['Incline Bench Press', 'squat', null],
  ] as const)('%s / %s → %s', (name, query, rank) => {
    expect(rankName(name, query)).toBe(rank)
  })
})
