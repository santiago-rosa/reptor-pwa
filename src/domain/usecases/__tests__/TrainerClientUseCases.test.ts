import { describe, it, expect, vi } from 'vitest'
import { GetMyClients } from '../GetMyClients'
import { GetMyTrainers } from '../GetMyTrainers'
import { InviteClient } from '../InviteClient'
import { GetTrainerInviteByCode, normalizeInviteCode } from '../GetTrainerInviteByCode'
import { AcceptTrainerInvite } from '../AcceptTrainerInvite'
import { DeclineTrainerInvite } from '../DeclineTrainerInvite'
import { ArchiveTrainerLink } from '../ArchiveTrainerLink'
import { GetPendingTrainerInvites } from '../GetPendingTrainerInvites'
import { GetClientStats } from '../GetClientStats'
import type { ITrainerClientRepository } from '../../repositories/ITrainerClientRepository'
import type { TrainerClient } from '../../entities/TrainerClient'

const link: TrainerClient = {
  id: 'tc-1',
  trainerId: 't-1',
  trainerName: 'Coach Alex',
  trainerEmail: 'alex@example.com',
  clientId: 'c-1',
  clientName: 'Client',
  clientEmail: 'client@example.com',
  inviteEmail: null,
  inviteCode: 'ABC123DEF456',
  status: 'active',
}

const mockRepo = (overrides: Partial<ITrainerClientRepository> = {}): ITrainerClientRepository => ({
  getClientsForTrainer: vi.fn().mockResolvedValue([link]),
  getTrainersForClient: vi.fn().mockResolvedValue([link]),
  getClientStats: vi.fn().mockResolvedValue([]),
  inviteClient: vi.fn().mockResolvedValue({ ...link, status: 'pending', clientId: null }),
  getPendingInvitesForClient: vi.fn().mockResolvedValue([]),
  getInviteByCode: vi.fn().mockResolvedValue(null),
  acceptInvite: vi.fn().mockResolvedValue(link),
  declineInvite: vi.fn().mockResolvedValue(undefined),
  archiveLink: vi.fn().mockResolvedValue({ ...link, status: 'archived' }),
  ...overrides,
})

describe('trainer-client read use cases', () => {
  it('GetMyClients returns links where the user is the trainer', async () => {
    const repo = mockRepo()
    await expect(new GetMyClients(repo).execute()).resolves.toEqual([link])
    expect(repo.getTrainersForClient).not.toHaveBeenCalled()
  })

  it('GetMyTrainers returns links where the user is the client', async () => {
    const repo = mockRepo()
    await expect(new GetMyTrainers(repo).execute()).resolves.toEqual([link])
    expect(repo.getClientsForTrainer).not.toHaveBeenCalled()
  })

  it('GetClientStats delegates to the repository', async () => {
    const repo = mockRepo()
    await new GetClientStats(repo).execute()
    expect(repo.getClientStats).toHaveBeenCalledTimes(1)
  })

  it('GetPendingTrainerInvites delegates to the repository', async () => {
    const repo = mockRepo()
    await new GetPendingTrainerInvites(repo).execute()
    expect(repo.getPendingInvitesForClient).toHaveBeenCalledTimes(1)
  })
})

describe('InviteClient', () => {
  it('normalizes the email', async () => {
    const repo = mockRepo()
    await new InviteClient(repo).execute('  Client@Example.COM ')
    expect(repo.inviteClient).toHaveBeenCalledWith('client@example.com')
  })

  it('creates a link invite when no email is given', async () => {
    const repo = mockRepo()
    await new InviteClient(repo).execute('   ')
    expect(repo.inviteClient).toHaveBeenCalledWith(null)
    await new InviteClient(repo).execute()
    expect(repo.inviteClient).toHaveBeenLastCalledWith(null)
  })

  it('rejects malformed emails before calling the server', async () => {
    const repo = mockRepo()
    await expect(new InviteClient(repo).execute('not-an-email')).rejects.toThrow('Invalid email address')
    expect(repo.inviteClient).not.toHaveBeenCalled()
  })
})

describe('invite codes', () => {
  it('normalizeInviteCode uppercases and validates', () => {
    expect(normalizeInviteCode(' abc123def456 ')).toBe('ABC123DEF456')
    expect(normalizeInviteCode('bad code!')).toBeNull()
    expect(normalizeInviteCode('')).toBeNull()
  })

  it('GetTrainerInviteByCode returns null for malformed codes without a request', async () => {
    const repo = mockRepo()
    await expect(new GetTrainerInviteByCode(repo).execute('../etc')).resolves.toBeNull()
    expect(repo.getInviteByCode).not.toHaveBeenCalled()
    await new GetTrainerInviteByCode(repo).execute('abc123def456')
    expect(repo.getInviteByCode).toHaveBeenCalledWith('ABC123DEF456')
  })
})

describe('AcceptTrainerInvite', () => {
  it('accepts by normalized code', async () => {
    const repo = mockRepo()
    await new AcceptTrainerInvite(repo).execute({ code: 'abc123def456' })
    expect(repo.acceptInvite).toHaveBeenCalledWith({ code: 'ABC123DEF456' })
  })

  it('accepts by invite id', async () => {
    const repo = mockRepo()
    await new AcceptTrainerInvite(repo).execute({ inviteId: 'tc-1' })
    expect(repo.acceptInvite).toHaveBeenCalledWith({ inviteId: 'tc-1' })
  })

  it('rejects malformed codes and missing ids', async () => {
    const repo = mockRepo()
    await expect(new AcceptTrainerInvite(repo).execute({ code: '!!' })).rejects.toThrow('no longer valid')
    await expect(new AcceptTrainerInvite(repo).execute({ inviteId: '' })).rejects.toThrow('Invite ID is required')
    expect(repo.acceptInvite).not.toHaveBeenCalled()
  })
})

describe('DeclineTrainerInvite / ArchiveTrainerLink', () => {
  it('require an id', async () => {
    const repo = mockRepo()
    await expect(new DeclineTrainerInvite(repo).execute('')).rejects.toThrow()
    await expect(new ArchiveTrainerLink(repo).execute('')).rejects.toThrow()
  })

  it('delegate to the repository', async () => {
    const repo = mockRepo()
    await new DeclineTrainerInvite(repo).execute('inv-1')
    expect(repo.declineInvite).toHaveBeenCalledWith('inv-1')
    const archived = await new ArchiveTrainerLink(repo).execute('tc-1')
    expect(archived.status).toBe('archived')
  })
})
