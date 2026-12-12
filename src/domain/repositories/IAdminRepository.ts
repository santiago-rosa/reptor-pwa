import type { AdminOverview } from '../entities/AdminOverview'

/**
 * Admin mode (Epic 33). The database decides who is an admin (`app_admins`, seeded by SQL only)
 * and every admin read refuses anyone else; the app only asks.
 */
export interface IAdminRepository {
  /** Whether the signed-in user is an admin */
  isAdmin(): Promise<boolean>
  getOverview(): Promise<AdminOverview>
}
