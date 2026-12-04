import { describe, it, expect, vi } from 'vitest'
import { GetTemplates } from '../GetTemplates'
import { ClonePlanToClients, CloneRoutineToClients } from '../CloneTemplateToClients'
import type { IPlanRepository } from '../../repositories/IPlanRepository'
import type { IRoutineRepository } from '../../repositories/IRoutineRepository'

const planRepo = (overrides: Partial<IPlanRepository> = {}) =>
  ({ findTemplates: vi.fn().mockResolvedValue([{ id: 'tp', name: 'Block' }]), cloneToClient: vi.fn(), ...overrides }) as unknown as IPlanRepository
const routineRepo = (overrides: Partial<IRoutineRepository> = {}) =>
  ({ findTemplates: vi.fn().mockResolvedValue([{ id: 'tr', name: 'Flow', exercises: [] }]), cloneToClient: vi.fn(), ...overrides }) as unknown as IRoutineRepository

describe('GetTemplates', () => {
  it('returns the trainer template plans and routines', async () => {
    const result = await new GetTemplates(planRepo(), routineRepo()).execute()
    expect(result).toEqual({ plans: [{ id: 'tp', name: 'Block' }], routines: [{ id: 'tr', name: 'Flow', exercises: [] }] })
  })
})

describe('ClonePlanToClients', () => {
  it('makes one independent copy per client (deduplicated) and reports each result', async () => {
    const cloneToClient = vi
      .fn()
      .mockResolvedValueOnce('copy-1')
      .mockRejectedValueOnce(new Error('Not one of your active clients'))
    const repo = planRepo({ cloneToClient })

    const results = await new ClonePlanToClients(repo).execute('tp', ['c-1', 'c-2', 'c-1'])

    expect(cloneToClient).toHaveBeenCalledTimes(2)
    expect(cloneToClient).toHaveBeenNthCalledWith(1, 'tp', 'c-1')
    expect(cloneToClient).toHaveBeenNthCalledWith(2, 'tp', 'c-2')
    expect(results).toEqual([
      { clientId: 'c-1', ok: true, newId: 'copy-1' },
      { clientId: 'c-2', ok: false, error: 'Not one of your active clients' },
    ])
  })

  it('requires at least one client', async () => {
    await expect(new ClonePlanToClients(planRepo()).execute('tp', [])).rejects.toThrow('Choose at least one client')
  })
})

describe('CloneRoutineToClients', () => {
  it('clones a routine to each client', async () => {
    const cloneToClient = vi.fn().mockResolvedValue('copy')
    const results = await new CloneRoutineToClients(routineRepo({ cloneToClient })).execute('tr', ['c-1'])
    expect(cloneToClient).toHaveBeenCalledWith('tr', 'c-1')
    expect(results).toEqual([{ clientId: 'c-1', ok: true, newId: 'copy' }])
  })

  it('requires a template', async () => {
    await expect(new CloneRoutineToClients(routineRepo()).execute('', ['c-1'])).rejects.toThrow('A template is required')
  })
})
