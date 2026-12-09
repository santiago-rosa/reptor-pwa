import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SupabaseExerciseRepository } from '../SupabaseExerciseRepository'
import type { ExerciseRow } from '../../types/ExerciseRow'

describe('SupabaseExerciseRepository', () => {
  it('fetches exercises ordered by name and maps snake_case to camelCase', async () => {
    const mockRows: ExerciseRow[] = [
      {
        id: '1',
        name: 'Bench Press',
        name_en: 'Bench Press',
        name_es: 'Press de banca',
        muscle_groups: ['chest', 'triceps'],
        equipment: 'barbell',
        category: 'strength',
        created_by: 'user-123',
        archived_at: null,
        created_at: '2026-01-01T00:00:00Z',
      },
    ]

    const mockOrder = vi.fn().mockResolvedValue({ data: mockRows, error: null })
    const mockSelect = vi.fn().mockReturnValue({ order: mockOrder })
    const mockFrom = vi.fn().mockReturnValue({ select: mockSelect })

    const mockClient = {
      from: mockFrom,
    } as unknown as SupabaseClient

    const repo = new SupabaseExerciseRepository(mockClient)
    const result = await repo.findAll()

    expect(mockFrom).toHaveBeenCalledWith('exercises')
    expect(mockSelect).toHaveBeenCalledWith('*')
    expect(mockOrder).toHaveBeenCalledWith('name', { ascending: true })
    expect(result).toEqual([
      {
        id: '1',
        name: 'Bench Press',
        nameEn: 'Bench Press',
        nameEs: 'Press de banca',
        muscleGroups: ['chest', 'triceps'],
        equipment: 'barbell',
        category: 'strength',
        createdBy: 'user-123',
        archivedAt: null,
      },
    ])
  })

  it('throws an error if Supabase query fails', async () => {
    const mockOrder = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'Database connection failed' },
    })
    const mockSelect = vi.fn().mockReturnValue({ order: mockOrder })
    const mockFrom = vi.fn().mockReturnValue({ select: mockSelect })

    const mockClient = {
      from: mockFrom,
    } as unknown as SupabaseClient

    const repo = new SupabaseExerciseRepository(mockClient)

    await expect(repo.findAll()).rejects.toThrow('Failed to fetch exercises: Database connection failed')
  })

  describe('create (P23.2)', () => {
    const insertChain = (result: { data: unknown; error: unknown }) => {
      const single = vi.fn().mockResolvedValue(result)
      const select = vi.fn().mockReturnValue({ single })
      const insert = vi.fn().mockReturnValue({ select })
      const from = vi.fn().mockReturnValue({ insert })
      return { client: { from } as unknown as SupabaseClient, insert }
    }
    const input = { name: 'Landmine Press', muscleGroups: ['chest', 'Pecho / Chest'], equipment: 'barbell', category: 'strength' }

    it('inserts without created_by (the database sets the owner) and maps the row', async () => {
      const row: ExerciseRow = {
        id: 'ex-9',
        name: 'Landmine Press',
        muscle_groups: ['chest', 'Pecho / Chest'],
        equipment: 'barbell',
        category: 'strength',
        created_by: 'coach-1',
        archived_at: null,
      }
      const { client, insert } = insertChain({ data: row, error: null })

      const result = await new SupabaseExerciseRepository(client).create(input)

      expect(insert).toHaveBeenCalledWith({
        name: 'Landmine Press',
        muscle_groups: ['chest', 'Pecho / Chest'],
        equipment: 'barbell',
        category: 'strength',
      })
      expect(result).toMatchObject({ id: 'ex-9', name: 'Landmine Press', createdBy: 'coach-1', archivedAt: null })
    })

    it('explains a duplicate name', async () => {
      const { client } = insertChain({ data: null, error: { code: '23505', message: 'duplicate key' } })
      await expect(new SupabaseExerciseRepository(client).create(input)).rejects.toThrow(
        'You already have an exercise called "Landmine Press"'
      )
    })

    it('reports other failures', async () => {
      const { client } = insertChain({ data: null, error: { code: '42501', message: 'denied' } })
      await expect(new SupabaseExerciseRepository(client).create(input)).rejects.toThrow('Failed to create exercise: denied')
    })
  })
})
