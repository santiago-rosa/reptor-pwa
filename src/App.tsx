import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AppLayout } from './presentation/layouts/AppLayout'
import { RoutineLibraryPage } from './presentation/pages/RoutineLibraryPage'
import { CreateRoutinePage } from './presentation/pages/CreateRoutinePage'
import { EditRoutinePage } from './presentation/pages/EditRoutinePage'
import { WorkoutHistoryPage } from './presentation/pages/WorkoutHistoryPage'
import { SessionDetailPage } from './presentation/pages/SessionDetailPage'
import { ProfilePage } from './presentation/pages/ProfilePage'
import { ProgressPage } from './presentation/pages/ProgressPage'
import { WorkoutSessionPage } from './presentation/pages/WorkoutSessionPage'
import { ExercisePickerPage } from './presentation/pages/ExercisePickerPage'
import { LoginPage } from './presentation/pages/LoginPage'
import { RegisterPage } from './presentation/pages/RegisterPage'
import { JoinTrainerPage } from './presentation/pages/JoinTrainerPage'
import { LegalPage } from './presentation/pages/LegalPage'
import { NotFoundPage } from './presentation/pages/NotFoundPage'
import { ErrorBoundary } from './presentation/components/ErrorBoundary'
import { AppUpdateBar } from './presentation/components/AppUpdateBar'
import { RequireAuth } from './presentation/components/RequireAuth'
import { RequireTrainer } from './presentation/components/RequireTrainer'
import { TrainerLayout } from './presentation/layouts/TrainerLayout'
import { TrainerClientsPage } from './presentation/pages/trainer/TrainerClientsPage'
import { TrainerClientDetailPage } from './presentation/pages/trainer/TrainerClientDetailPage'
import { TrainerTemplatesPage } from './presentation/pages/trainer/TrainerTemplatesPage'
import { TemplateRoutineBuilderPage } from './presentation/pages/trainer/TemplateRoutineBuilderPage'
import { TrainerRoutineBuilderPage } from './presentation/pages/trainer/TrainerRoutineBuilderPage'
import { TrainerSessionDetailPage } from './presentation/pages/trainer/TrainerSessionDetailPage'
import { TrainerPaymentsPage } from './presentation/pages/trainer/TrainerPaymentsPage'
import { RequireAdmin } from './presentation/components/RequireAdmin'
import { AdminLayout } from './presentation/layouts/AdminLayout'
import { AdminOverviewPage } from './presentation/pages/admin/AdminOverviewPage'
import { AdminCoachDetailPage } from './presentation/pages/admin/AdminCoachDetailPage'
import { AdminGymsPage } from './presentation/pages/admin/AdminGymsPage'
import { AdminOrgChartPage } from './presentation/pages/admin/AdminOrgChartPage'
import { JoinGymPage } from './presentation/pages/JoinGymPage'
import { JoinCoachPage } from './presentation/pages/JoinCoachPage'
import { RequireGymStaff } from './presentation/components/RequireGymStaff'
import { GymLayout } from './presentation/layouts/GymLayout'
import { GymPeoplePage } from './presentation/pages/gym/GymPeoplePage'
import { GymInvitePage } from './presentation/pages/gym/GymInvitePage'
import { GymMemberDetailPage } from './presentation/pages/gym/GymMemberDetailPage'
import { GymRoutineBuilderPage } from './presentation/pages/gym/GymRoutineBuilderPage'
import { GymTemplatesPage } from './presentation/pages/gym/GymTemplatesPage'
import { GymTemplateBuilderPage } from './presentation/pages/gym/GymTemplateBuilderPage'
import { GymSessionDetailPage } from './presentation/pages/gym/GymSessionDetailPage'
import { GymOverviewPage } from './presentation/pages/gym/GymOverviewPage'
import { GymSettingsPage } from './presentation/pages/gym/GymSettingsPage'
import { useOfflineSync } from './presentation/hooks/useOfflineSync'
import { useBackgroundRefresh } from './presentation/hooks/useBackgroundRefresh'
import { useDocumentLanguage } from './presentation/i18n/useT'
import { useTheme } from './presentation/hooks/useTheme'

export function App() {
  useOfflineSync()
  useBackgroundRefresh()
  useDocumentLanguage()
  useTheme()

  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}

/** Every route, inside the crash screen's boundary (P34.4). Navigating clears a crash. */
export function AppRoutes() {
  const location = useLocation()
  return (
    <ErrorBoundary resetKey={location.pathname}>
      {/* A new version is waiting: offer it, and apply it on the next screen change */}
      <AppUpdateBar />
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/privacy" element={<LegalPage />} />
        <Route path="/terms" element={<LegalPage focus="terms" />} />
        {/* Protected routes */}
        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Navigate to="/routines" replace />} />
            <Route path="/routines" element={<RoutineLibraryPage />} />
            <Route path="/routines/new" element={<CreateRoutinePage />} />
            <Route path="/routines/:id/edit" element={<EditRoutinePage />} />
            <Route path="/history" element={<WorkoutHistoryPage />} />
            <Route path="/history/:id" element={<SessionDetailPage />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/join/:code" element={<JoinTrainerPage />} />
            {/* Gyms (P36.2): joining with a link */}
            <Route path="/gym/join/:code" element={<JoinGymPage />} />
            {/* Coach invite links (P35.2): Trainer Mode on, from a link the admin sent */}
            <Route path="/coach/join/:code" element={<JoinCoachPage />} />
          </Route>
          {/* A gym's environment (P36.3), for its owner and coaches */}
          <Route path="/gyms/:orgId" element={<RequireGymStaff />}>
            <Route element={<GymLayout />}>
              <Route index element={<Navigate to="overview" replace />} />
              <Route path="overview" element={<GymOverviewPage />} />
              <Route path="members" element={<GymPeoplePage show="members" />} />
              <Route path="members/:memberId" element={<GymMemberDetailPage />} />
              <Route path="members/:memberId/routines/new" element={<GymRoutineBuilderPage />} />
              <Route path="members/:memberId/routines/:routineId/edit" element={<GymRoutineBuilderPage />} />
              <Route path="members/:memberId/workouts/:sessionId" element={<GymSessionDetailPage />} />
              <Route path="coaches" element={<GymPeoplePage show="coaches" />} />
              <Route path="templates" element={<GymTemplatesPage />} />
              <Route path="templates/routines/new" element={<GymTemplateBuilderPage />} />
              <Route path="templates/routines/:routineId/edit" element={<GymTemplateBuilderPage />} />
              <Route path="invite" element={<GymInvitePage />} />
              <Route path="settings" element={<GymSettingsPage />} />
              <Route path="*" element={<Navigate to="overview" replace />} />
            </Route>
          </Route>
          {/* Trainer Mode */}
          <Route element={<RequireTrainer />}>
            <Route element={<TrainerLayout />}>
              <Route path="/trainer" element={<Navigate to="/trainer/clients" replace />} />
              <Route path="/trainer/clients" element={<TrainerClientsPage />} />
              <Route path="/trainer/clients/:clientId" element={<TrainerClientDetailPage />} />
              <Route path="/trainer/clients/:clientId/routines/new" element={<TrainerRoutineBuilderPage />} />
              <Route path="/trainer/clients/:clientId/routines/:routineId/edit" element={<TrainerRoutineBuilderPage />} />
              <Route path="/trainer/clients/:clientId/history/:sessionId" element={<TrainerSessionDetailPage />} />
              <Route path="/trainer/templates" element={<TrainerTemplatesPage />} />
              <Route path="/trainer/payments" element={<TrainerPaymentsPage />} />
              <Route path="/trainer/templates/routines/new" element={<TemplateRoutineBuilderPage />} />
              <Route path="/trainer/templates/routines/:routineId/edit" element={<TemplateRoutineBuilderPage />} />
              <Route path="/trainer/*" element={<Navigate to="/trainer/clients" replace />} />
            </Route>
          </Route>
          {/* Admin mode (P33.1): the database refuses admin reads to anyone else */}
          <Route element={<RequireAdmin />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<AdminOverviewPage />} />
              <Route path="/admin/coaches/:coachId" element={<AdminCoachDetailPage />} />
              <Route path="/admin/gyms" element={<AdminGymsPage />} />
              {/* Every link in one tree (P39.2) */}
              <Route path="/admin/org-chart" element={<AdminOrgChartPage />} />
              <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
            </Route>
          </Route>
        </Route>
        {/* Routes that don't need the layout but still require auth */}
        <Route element={<RequireAuth />}>
          <Route path="/exercises/pick" element={<ExercisePickerPage />} />
          <Route path="/session" element={<WorkoutSessionPage />} />
        </Route>
        {/* Anything else (P34.4), signed in or out */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </ErrorBoundary>
  )
}

export default App
