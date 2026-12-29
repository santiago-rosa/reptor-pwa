/**
 * Integration harness: real users on the local Supabase stack, each with their own client,
 * and the domain use cases wired to the Supabase repositories exactly as the stores wire them.
 * Every test creates its own users, so tests never share state.
 */
import { inject } from 'vitest'
import { createClient, type SupabaseClient, type SupabaseClientOptions } from '@supabase/supabase-js'
import type { LocalStack } from './localStack'
import type { Routine } from '@/domain/entities/Routine'
import type { TrainerClient } from '@/domain/entities/TrainerClient'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'
import { SupabaseExerciseRepository } from '@/infrastructure/supabase/repositories/SupabaseExerciseRepository'
import { SupabasePlanRepository } from '@/infrastructure/supabase/repositories/SupabasePlanRepository'
import { SupabaseProfileRepository } from '@/infrastructure/supabase/repositories/SupabaseProfileRepository'
import { SupabaseRoutineRepository } from '@/infrastructure/supabase/repositories/SupabaseRoutineRepository'
import { SupabaseTrainerClientRepository } from '@/infrastructure/supabase/repositories/SupabaseTrainerClientRepository'
import { SupabaseWorkoutSessionRepository } from '@/infrastructure/supabase/repositories/SupabaseWorkoutSessionRepository'
import { SupabaseAdminRepository } from '@/infrastructure/supabase/repositories/SupabaseAdminRepository'
import { SupabaseOrganizationRepository } from '@/infrastructure/supabase/repositories/SupabaseOrganizationRepository'
import { SupabasePaymentRepository } from '@/infrastructure/supabase/repositories/SupabasePaymentRepository'
import { GetPaymentSettings, SavePaymentSettings } from '@/domain/usecases/ManagePaymentSettings'
import { GetClientFees, RemoveClientFee, SetClientFee } from '@/domain/usecases/ManageClientFees'
import {
  AddExtraCharge,
  ClaimPayment,
  DecidePaymentClaim,
  LoadMyCharges,
  WithdrawPaymentClaim,
  DeleteClientCharge,
  DeleteClientPayment,
  LoadClientCharges,
  RecordClientPayment,
  UpdateClientPayment,
} from '@/domain/usecases/ManageClientCharges'
import { GetMyOrganizations } from '@/domain/usecases/GetMyOrganizations'
import { CloneGymPlanToMembers, CloneGymRoutineToMembers } from '@/domain/usecases/CloneGymTemplateToMembers'
import { GetGymInvites } from '@/domain/usecases/GetGymInvites'
import { CreateGymInvite } from '@/domain/usecases/CreateGymInvite'
import { RevokeGymInvite } from '@/domain/usecases/RevokeGymInvite'
import { LookupGymInvite } from '@/domain/usecases/LookupGymInvite'
import { JoinGym } from '@/domain/usecases/JoinGym'
import { LeaveGym } from '@/domain/usecases/LeaveGym'
import { GetGymPeople } from '@/domain/usecases/GetGymPeople'
import { RemoveGymPerson } from '@/domain/usecases/RemoveGymPerson'
import { GetGymMemberActivity } from '@/domain/usecases/GetGymMemberActivity'
import { GetGymActionLog } from '@/domain/usecases/GetGymActionLog'
import { RenameGym } from '@/domain/usecases/RenameGym'
import { ListAdminOrganizations } from '@/domain/usecases/ListAdminOrganizations'
import { CreateAdminOrganization } from '@/domain/usecases/CreateAdminOrganization'
import { SetOrganizationOwner } from '@/domain/usecases/SetOrganizationOwner'
import { CheckAdminAccess } from '@/domain/usecases/CheckAdminAccess'
import { GetAdminOverview } from '@/domain/usecases/GetAdminOverview'
import { ListAdminCoaches } from '@/domain/usecases/ListAdminCoaches'
import { GetAdminCoachDetail } from '@/domain/usecases/GetAdminCoachDetail'
import { ListCoachSubscriptions } from '@/domain/usecases/ListCoachSubscriptions'
import { SetCoachSubscription } from '@/domain/usecases/SetCoachSubscription'
import { AcceptTrainerInvite } from '@/domain/usecases/AcceptTrainerInvite'
import { ArchiveTrainerLink } from '@/domain/usecases/ArchiveTrainerLink'
import { AssignRoutineToPlan } from '@/domain/usecases/AssignRoutineToPlan'
import { ClonePlanToClients, CloneRoutineToClients } from '@/domain/usecases/CloneTemplateToClients'
import { CreateExercise } from '@/domain/usecases/CreateExercise'
import { CreatePlan } from '@/domain/usecases/CreatePlan'
import { CreateRoutine } from '@/domain/usecases/CreateRoutine'
import { DeclineTrainerInvite } from '@/domain/usecases/DeclineTrainerInvite'
import { DeletePlan } from '@/domain/usecases/DeletePlan'
import { DeleteRoutine } from '@/domain/usecases/DeleteRoutine'
import { GetCoachAccess } from '@/domain/usecases/GetCoachAccess'
import { RequestCoachAccess } from '@/domain/usecases/RequestCoachAccess'
import { ListCoachRequests } from '@/domain/usecases/ListCoachRequests'
import { CreateCoachInvite } from '@/domain/usecases/CreateCoachInvite'
import { ListLinkTree } from '@/domain/usecases/ListLinkTree'
import { UnlinkFromOrgChart } from '@/domain/usecases/UnlinkFromOrgChart'
import { ListCoachInvites } from '@/domain/usecases/ListCoachInvites'
import { RevokeCoachInvite } from '@/domain/usecases/RevokeCoachInvite'
import { LookupCoachInvite } from '@/domain/usecases/LookupCoachInvite'
import { AcceptCoachInvite } from '@/domain/usecases/AcceptCoachInvite'
import { DecideCoachRequest } from '@/domain/usecases/DecideCoachRequest'
import { SetTrainerMode } from '@/domain/usecases/SetTrainerMode'
import { SetAccountBlocked } from '@/domain/usecases/SetAccountBlocked'
import { FinishSession } from '@/domain/usecases/FinishSession'
import { DeleteWorkoutSession } from '@/domain/usecases/DeleteWorkoutSession'
import { EditFinishedSession } from '@/domain/usecases/EditFinishedSession'
import { GetPendingReviews } from '@/domain/usecases/GetPendingReviews'
import { GetAllExercises } from '@/domain/usecases/GetAllExercises'
import { GetAllPlans } from '@/domain/usecases/GetAllPlans'
import { GetAllRoutines } from '@/domain/usecases/GetAllRoutines'
import { GetClientStats } from '@/domain/usecases/GetClientStats'
import { GetCurrentProfile } from '@/domain/usecases/GetCurrentProfile'
import { GetMyClients } from '@/domain/usecases/GetMyClients'
import { GetMyTrainers } from '@/domain/usecases/GetMyTrainers'
import { GetPendingTrainerInvites } from '@/domain/usecases/GetPendingTrainerInvites'
import { GetTemplates } from '@/domain/usecases/GetTemplates'
import { GetTrainerInviteByCode } from '@/domain/usecases/GetTrainerInviteByCode'
import { GetWorkoutHistory } from '@/domain/usecases/GetWorkoutHistory'
import { GetWorkoutSession } from '@/domain/usecases/GetWorkoutSession'
import { ReviewClientSession } from '@/domain/usecases/ReviewClientSession'
import { InviteClient } from '@/domain/usecases/InviteClient'
import { StartSession } from '@/domain/usecases/StartSession'
import { UpdatePlan } from '@/domain/usecases/UpdatePlan'
import { UpdateProfile } from '@/domain/usecases/UpdateProfile'
import { UpdateRoutine } from '@/domain/usecases/UpdateRoutine'

declare module 'vitest' {
  export interface ProvidedContext {
    localStack: LocalStack
  }
}

/**
 * supabase-js builds a realtime client eagerly, and Node < 22 has no global WebSocket.
 * These suites never subscribe to realtime, so any attempt to open a socket is a bug.
 */
class NoRealtimeWebSocket {
  constructor() {
    throw new Error('Realtime is not used in integration tests')
  }
}

type RealtimeTransport = NonNullable<NonNullable<SupabaseClientOptions<'public'>['realtime']>['transport']>

const newClient = (key: string): SupabaseClient =>
  createClient(inject('localStack').url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    realtime: { transport: NoRealtimeWebSocket as unknown as RealtimeTransport },
  })

let admin: SupabaseClient | undefined
const adminClient = () => (admin ??= newClient(inject('localStack').serviceRoleKey))

const buildRepos = (client: SupabaseClient) => ({
  exercises: new SupabaseExerciseRepository(client),
  plans: new SupabasePlanRepository(client),
  profiles: new SupabaseProfileRepository(client),
  routines: new SupabaseRoutineRepository(client),
  links: new SupabaseTrainerClientRepository(client),
  sessions: new SupabaseWorkoutSessionRepository(client),
  admin: new SupabaseAdminRepository(client),
  organizations: new SupabaseOrganizationRepository(client),
  payments: new SupabasePaymentRepository(client),
})

type Repos = ReturnType<typeof buildRepos>

const buildUseCases = (r: Repos) => ({
  getAllExercises: new GetAllExercises(r.exercises),
  createExercise: new CreateExercise(r.exercises),
  getCurrentProfile: new GetCurrentProfile(r.profiles),
  updateProfile: new UpdateProfile(r.profiles),
  getCoachAccess: new GetCoachAccess(r.profiles),
  requestCoachAccess: new RequestCoachAccess(r.profiles),
  lookupCoachInvite: new LookupCoachInvite(r.profiles),
  acceptCoachInvite: new AcceptCoachInvite(r.profiles),
  getAllPlans: new GetAllPlans(r.plans),
  createPlan: new CreatePlan(r.plans),
  updatePlan: new UpdatePlan(r.plans),
  deletePlan: new DeletePlan(r.plans),
  getAllRoutines: new GetAllRoutines(r.routines),
  createRoutine: new CreateRoutine(r.routines),
  updateRoutine: new UpdateRoutine(r.routines),
  deleteRoutine: new DeleteRoutine(r.routines),
  assignRoutineToPlan: new AssignRoutineToPlan(r.routines),
  getTemplates: new GetTemplates(r.plans, r.routines),
  clonePlanToClients: new ClonePlanToClients(r.plans),
  cloneRoutineToClients: new CloneRoutineToClients(r.routines),
  startSession: new StartSession(),
  finishSession: new FinishSession(r.sessions),
  editFinishedSession: new EditFinishedSession(r.sessions),
  deleteWorkoutSession: new DeleteWorkoutSession(r.sessions),
  getWorkoutHistory: new GetWorkoutHistory(r.sessions),
  getWorkoutSession: new GetWorkoutSession(r.sessions),
  reviewClientSession: new ReviewClientSession(r.sessions),
  getPendingReviews: new GetPendingReviews(r.sessions),
  inviteClient: new InviteClient(r.links),
  getInviteByCode: new GetTrainerInviteByCode(r.links),
  getPendingInvites: new GetPendingTrainerInvites(r.links),
  acceptInvite: new AcceptTrainerInvite(r.links),
  declineInvite: new DeclineTrainerInvite(r.links),
  archiveLink: new ArchiveTrainerLink(r.links),
  getMyClients: new GetMyClients(r.links),
  getMyTrainers: new GetMyTrainers(r.links),
  getClientStats: new GetClientStats(r.links),
  checkAdminAccess: new CheckAdminAccess(r.admin),
  getAdminOverview: new GetAdminOverview(r.admin),
  listAdminCoaches: new ListAdminCoaches(r.admin),
  getAdminCoachDetail: new GetAdminCoachDetail(r.admin),
  listCoachSubscriptions: new ListCoachSubscriptions(r.admin),
  setCoachSubscription: new SetCoachSubscription(r.admin),
  listCoachRequests: new ListCoachRequests(r.admin),
  decideCoachRequest: new DecideCoachRequest(r.admin),
  createCoachInvite: new CreateCoachInvite(r.admin),
  listLinkTree: new ListLinkTree(r.admin),
  unlinkFromOrgChart: new UnlinkFromOrgChart(r.admin),
  listCoachInvites: new ListCoachInvites(r.admin),
  revokeCoachInvite: new RevokeCoachInvite(r.admin),
  setTrainerMode: new SetTrainerMode(r.admin),
  setAccountBlocked: new SetAccountBlocked(r.admin),
  listOrganizations: new ListAdminOrganizations(r.admin),
  createOrganization: new CreateAdminOrganization(r.admin),
  setOrganizationOwner: new SetOrganizationOwner(r.admin),
  getMyOrganizations: new GetMyOrganizations(r.organizations),
  cloneGymPlanToMembers: new CloneGymPlanToMembers(r.plans),
  cloneGymRoutineToMembers: new CloneGymRoutineToMembers(r.routines),
  getGymInvites: new GetGymInvites(r.organizations),
  createGymInvite: new CreateGymInvite(r.organizations),
  revokeGymInvite: new RevokeGymInvite(r.organizations),
  lookupGymInvite: new LookupGymInvite(r.organizations),
  joinGym: new JoinGym(r.organizations),
  leaveGym: new LeaveGym(r.organizations),
  getGymPeople: new GetGymPeople(r.organizations),
  removeGymPerson: new RemoveGymPerson(r.organizations),
  getGymMemberActivity: new GetGymMemberActivity(r.organizations),
  getGymActionLog: new GetGymActionLog(r.organizations),
  renameGym: new RenameGym(r.organizations),
  getPaymentSettings: new GetPaymentSettings(r.payments),
  savePaymentSettings: new SavePaymentSettings(r.payments),
  getClientFees: new GetClientFees(r.payments),
  setClientFee: new SetClientFee(r.payments),
  removeClientFee: new RemoveClientFee(r.payments),
  loadClientCharges: new LoadClientCharges(r.payments),
  recordClientPayment: new RecordClientPayment(r.payments),
  updateClientPayment: new UpdateClientPayment(r.payments),
  deleteClientPayment: new DeleteClientPayment(r.payments),
  deleteClientCharge: new DeleteClientCharge(r.payments),
  addExtraCharge: new AddExtraCharge(r.payments),
  decidePaymentClaim: new DecidePaymentClaim(r.payments),
  loadMyCharges: new LoadMyCharges(r.payments),
  claimPayment: new ClaimPayment(r.payments),
  withdrawPaymentClaim: new WithdrawPaymentClaim(r.payments),
})

export interface TestUser {
  id: string
  email: string
  fullName: string
  /** For signing in again (e.g. after being blocked, P33.5) */
  password: string
  /** Signed-in client for raw queries (e.g. trying writes the app never sends) */
  client: SupabaseClient
  repos: Repos
  uc: ReturnType<typeof buildUseCases>
}

/** A fresh, signed-out client (anon key), e.g. to try signing in as a blocked user (P33.5) */
export const anonClient = (): SupabaseClient => newClient(inject('localStack').anonKey)

/** A confirmed `@test.local` user, signed in with their own client. */
export async function createUser(label: string, opts: { trainer?: boolean } = {}): Promise<TestUser> {
  const email = `${label.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}@test.local`
  const password = `Int-${crypto.randomUUID()}`
  const fullName = `${label} Tester`

  const { data, error } = await adminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  })
  if (error || !data.user) throw new Error(`Could not create test user: ${error?.message}`)

  const client = newClient(inject('localStack').anonKey)
  const { error: signInError } = await client.auth.signInWithPassword({ email, password })
  if (signInError) throw new Error(`Could not sign in test user: ${signInError.message}`)

  const repos = buildRepos(client)
  const user: TestUser = { id: data.user.id, email, fullName, password, client, repos, uc: buildUseCases(repos) }
  if (opts.trainer) await grantTrainerMode(user)
  return user
}

/**
 * Trainer Mode is granted, never self-served (P35.1): fixtures switch it on as the database owner.
 * The request-and-approve flow itself is proven in coachAccess.int.test.ts.
 */
export async function grantTrainerMode(user: TestUser): Promise<void> {
  const { error } = await adminClient().from('profiles').update({ is_trainer: true }).eq('id', user.id)
  if (error) throw new Error(`Could not make ${user.email} a coach: ${error.message}`)
}

/** Adds the user to `app_admins` the way the live admin is added: by SQL as the database owner, never by the app. */
export async function makeAdmin(user: TestUser): Promise<void> {
  const { error } = await adminClient().from('app_admins').insert({ user_id: user.id })
  if (error) throw new Error(`Could not make ${user.email} an admin: ${error.message}`)
}

/** Trainer invites the client by email; the client accepts from their pending invites. */
export async function linkByEmail(trainer: TestUser, client: TestUser): Promise<TrainerClient> {
  const invite = await trainer.uc.inviteClient.execute(client.email)
  return client.uc.acceptInvite.execute({ inviteId: invite.id })
}

/** Trainer creates a shareable link; the client accepts it by code. */
export async function linkByCode(trainer: TestUser, client: TestUser): Promise<TrainerClient> {
  const invite = await trainer.uc.inviteClient.execute(null)
  return client.uc.acceptInvite.execute({ code: invite.inviteCode })
}

/**
 * Runs an action the database should refuse and returns its error, if any.
 * RLS doesn't raise on a refused UPDATE or DELETE (it matches 0 rows), so callers
 * must assert on the stored state afterwards rather than on the error.
 */
export async function attempt(action: () => Promise<unknown>): Promise<Error | null> {
  try {
    await action()
    return null
  } catch (err) {
    return err instanceof Error ? err : new Error(String(err))
  }
}

let catalogCache: string[] | undefined

/** `n` real exercise ids from the seeded catalog. */
export async function exerciseIds(user: TestUser, n: number): Promise<string[]> {
  catalogCache ??= (await user.uc.getAllExercises.execute()).filter((e) => !e.createdBy).map((e) => e.id)
  if (catalogCache.length < n) throw new Error('Exercise catalog is too small; run `npm run db:reset`')
  return catalogCache.slice(0, n)
}

/** A routine of the user's own with `count` catalog exercises (3 sets of 8–12). */
export async function ownRoutine(user: TestUser, name = 'Push Day', count = 2, planId: string | null = null): Promise<Routine> {
  const ids = await exerciseIds(user, count)
  return user.uc.createRoutine.execute({
    name,
    planId,
    exercises: ids.map((exerciseId, orderIndex) => ({ exerciseId, orderIndex, sets: 3, repsMin: 8, repsMax: 12 })),
  })
}

/** Starts a session from a routine, completes every set and finishes it, as the session page does. */
export async function logWorkout(
  user: TestUser,
  routine: Routine,
  opts: { startedAt?: Date; weightKg?: number; reps?: number; rpe?: number } = {}
): Promise<WorkoutSession> {
  const session = user.uc.startSession.execute({ routine, userId: user.id })
  const startedAt = opts.startedAt ?? new Date()
  session.startedAt = startedAt
  session.finishedAt = new Date(startedAt.getTime() + 45 * 60_000)
  for (const exercise of session.exercises) {
    for (const set of exercise.sets) {
      set.weightKg = opts.weightKg ?? 60
      set.reps = opts.reps ?? 10
      set.rpe = opts.rpe ?? 8
      set.isCompleted = true
    }
  }
  return user.uc.finishSession.execute(session)
}
