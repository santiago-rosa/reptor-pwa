import { describe, it, expect, vi } from 'vitest'
import { GetMyClients } from '../GetMyClients'
import { GetMyTrainers } from '../GetMyTrainers'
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

describe('trainer-client use cases', () => {
  it('GetMyClients returns links where the user is the trainer', async () => {
    const repo: ITrainerClientRepository = {
      getClientsForTrainer: vi.fn().mockResolvedValue([link]),
      getTrainersForClient: vi.fn(),
    }
    await expect(new GetMyClients(repo).execute()).resolves.toEqual([link])
    expect(repo.getTrainersForClient).not.toHaveBeenCalled()
  })

  it('GetMyTrainers returns links where the user is the client', async () => {
    const repo: ITrainerClientRepository = {
      getClientsForTrainer: vi.fn(),
      getTrainersForClient: vi.fn().mockResolvedValue([link]),
    }
    await expect(new GetMyTrainers(repo).execute()).resolves.toEqual([link])
    expect(repo.getClientsForTrainer).not.toHaveBeenCalled()
  })
})
