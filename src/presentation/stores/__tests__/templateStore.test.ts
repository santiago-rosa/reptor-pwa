import { describe, it, expect, vi } from 'vitest'
import { createTemplateStore, type TemplateUseCases } from '../templateStore'

const make = () => {
  const usecases = {
    getTemplates: {
      execute: vi.fn().mockResolvedValue({
        plans: [{ id: 'tp', name: 'Block', isTemplate: true }],
        routines: [{ id: 'tr', name: 'Upper', planId: 'tp', isTemplate: true, exercises: [] }],
      }),
    },
    createPlan: { execute: vi.fn().mockResolvedValue({ id: 'tp-new', name: 'New', isTemplate: true }) },
    updatePlan: { execute: vi.fn().mockResolvedValue({ id: 'tp', name: 'Renamed', isTemplate: true }) },
    deletePlan: { execute: vi.fn().mockResolvedValue(undefined) },
    createRoutine: { execute: vi.fn().mockResolvedValue({ id: 'tr-new', name: 'Flow', isTemplate: true, exercises: [] }) },
    updateRoutine: { execute: vi.fn().mockResolvedValue({ id: 'tr', name: 'Upper v2', planId: 'tp', exercises: [] }) },
    deleteRoutine: { execute: vi.fn().mockResolvedValue(undefined) },
    clonePlan: { execute: vi.fn().mockResolvedValue([{ clientId: 'c-1', ok: true, newId: 'x' }]) },
    cloneRoutine: { execute: vi.fn().mockResolvedValue([{ clientId: 'c-1', ok: true, newId: 'y' }]) },
  }
  return { store: createTemplateStore(usecases as unknown as TemplateUseCases), usecases }
}

describe('templateStore', () => {
  it('loads templates once unless forced', async () => {
    const { store, usecases } = make()
    await store.getState().fetchTemplates()
    await store.getState().fetchTemplates()
    expect(usecases.getTemplates.execute).toHaveBeenCalledTimes(1)
    expect(store.getState().plans).toHaveLength(1)
    await store.getState().fetchTemplates(true)
    expect(usecases.getTemplates.execute).toHaveBeenCalledTimes(2)
  })

  it('keeps an error when loading fails', async () => {
    const { store, usecases } = make()
    usecases.getTemplates.execute.mockRejectedValueOnce(new Error('offline'))
    await store.getState().fetchTemplates()
    expect(store.getState()).toMatchObject({ error: 'offline', loading: false, hasFetched: false })
  })

  it('creates plans and routines as templates', async () => {
    const { store, usecases } = make()
    await store.getState().createPlan('New')
    expect(usecases.createPlan.execute).toHaveBeenCalledWith({ name: 'New', isTemplate: true })
    await store.getState().createRoutine({ name: 'Flow', planId: null, exercises: [] })
    expect(usecases.createRoutine.execute).toHaveBeenCalledWith({ name: 'Flow', planId: null, exercises: [], isTemplate: true })
    expect(store.getState().plans.map((p) => p.id)).toContain('tp-new')
    expect(store.getState().routines[0]!.id).toBe('tr-new')
  })

  it('detaches routines locally when their template plan is deleted', async () => {
    const { store } = make()
    await store.getState().fetchTemplates()
    await store.getState().deletePlan('tp')
    expect(store.getState().plans).toEqual([])
    expect(store.getState().routines[0]!.planId).toBeNull()
  })

  it('assigns templates to clients through the clone use cases', async () => {
    const { store, usecases } = make()
    await expect(store.getState().assignPlan('tp', ['c-1'])).resolves.toEqual([{ clientId: 'c-1', ok: true, newId: 'x' }])
    expect(usecases.clonePlan.execute).toHaveBeenCalledWith('tp', ['c-1'])
    await store.getState().assignRoutine('tr', ['c-1'])
    expect(usecases.cloneRoutine.execute).toHaveBeenCalledWith('tr', ['c-1'])
  })
})
