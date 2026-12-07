import React, { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { api } from '../services/api.js';
import {
  clearSession,
  setInitialized,
  setSession,
  useAppDispatch,
  useAppSelector,
} from '../store/index.js';
import { AppLayout } from '../layouts/AppLayout.js';
import {
  AcceptInvitationPage,
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from '../pages/auth/AuthPages.js';
import { DashboardPage } from '../pages/DashboardPage.js';
import { CrmPage } from '../pages/CrmPage.js';
import { PipelinePage } from '../pages/PipelinePage.js';
import { ProjectsPage } from '../pages/ProjectsPage.js';
import { ProjectDetailPage } from '../pages/ProjectDetailPage.js';
import { TasksPage } from '../pages/TasksPage.js';
import { TeamPage } from '../pages/TeamPage.js';
import { CalendarPage } from '../pages/CalendarPage.js';
import { ReportsPage } from '../pages/ReportsPage.js';
import { NotificationsPage } from '../pages/NotificationsPage.js';
import { SettingsPage } from '../pages/SettingsPage.js';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { accessToken, isInitialized } = useAppSelector((s) => s.auth);
  const location = useLocation();

  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-600 dark:text-slate-400">
          <div className="w-5 h-5 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
          <span>Restoring secure workspace session...</span>
        </div>
      </div>
    );
  }

  if (!accessToken) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}

export function AppRouter() {
  const dispatch = useAppDispatch();
  const { accessToken, isInitialized } = useAppSelector((s) => s.auth);

  useEffect(() => {
    if (isInitialized) return;
    if (accessToken) {
      dispatch(setInitialized(true));
      return;
    }

    api
      .post('/auth/refresh')
      .then((res) => {
        dispatch(setSession(res.data.data));
      })
      .catch(() => {
        dispatch(clearSession());
      });
  }, [accessToken, dispatch, isInitialized]);

  return (
    <Routes>
      {/* Public Authentication Routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/accept-invitation" element={<AcceptInvitationPage />} />

      {/* Protected Enterprise Workspace Routes */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="crm" element={<CrmPage />} />
        <Route path="pipeline" element={<PipelinePage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/:id" element={<ProjectDetailPage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="team" element={<TeamPage />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
