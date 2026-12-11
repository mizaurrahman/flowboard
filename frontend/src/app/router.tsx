import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from './RequireAuth'
import { Shell } from '../components/Shell'
import { LoginPage } from '../pages/LoginPage'
import { RegisterPage } from '../pages/RegisterPage'
import { HomeRedirect } from '../pages/HomeRedirect'
import { WorkspaceHomePage } from '../pages/WorkspaceHomePage'
import { MembersPage } from '../pages/MembersPage'
import { BoardPage } from '../pages/BoardPage'
import { ProjectSettingsPage } from '../pages/ProjectSettingsPage'

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route element={<RequireAuth />}>
          <Route element={<Shell />}>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/w/:workspaceId" element={<WorkspaceHomePage />} />
            <Route path="/w/:workspaceId/members" element={<MembersPage />} />
            <Route path="/w/:workspaceId/projects/:projectId" element={<BoardPage />} />
            <Route
              path="/w/:workspaceId/projects/:projectId/settings"
              element={<ProjectSettingsPage />}
            />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
