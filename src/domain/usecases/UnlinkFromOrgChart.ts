import type { UnlinkTarget } from '../entities/LinkTree'
import type { IAdminRepository } from '../repositories/IAdminRepository'

/**
 * The admin cuts a link from the org chart (P39.3), with the same effect as the people's own unlink:
 * nothing is deleted and history before today stays readable. Admin only: the database refuses anyone else.
 */
export class UnlinkFromOrgChart {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  execute(target: UnlinkTarget): Promise<void> {
    switch (target.kind) {
      case 'coach_client':
        if (!target.linkId) throw new Error('Link ID is required')
        return this.repo.endTrainerLink(target.linkId)
      case 'gym':
        if (!target.orgId || !target.userId) throw new Error('Gym and user are required')
        return this.repo.removeFromGym(target.orgId, target.userId)
      case 'invite':
        if (!target.linkId) throw new Error('Invite ID is required')
        return this.repo.cancelTrainerInvite(target.linkId)
    }
  }
}
