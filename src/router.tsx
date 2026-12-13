import { createBrowserRouter, Navigate } from 'react-router';
import { GuestOnly, RequireAuth, RequireSuperAdmin } from '@/auth/guards';
import { AdminLayout } from '@/layouts/AdminLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { BackofficeLayout } from '@/layouts/BackofficeLayout';
import { AdminCommentsPage } from '@/pages/admin/AdminCommentsPage';
import { AdminCountriesPage } from '@/pages/admin/AdminCountriesPage';
import { AdminCountryEditPage } from '@/pages/admin/AdminCountryEditPage';
import { AdminOrganizationDetailPage } from '@/pages/admin/AdminOrganizationDetailPage';
import { AdminOrganizationsPage } from '@/pages/admin/AdminOrganizationsPage';
import { AdminThemesPage } from '@/pages/admin/AdminThemesPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { BranchesPage } from '@/pages/backoffice/BranchesPage';
import { CommentsPage } from '@/pages/backoffice/CommentsPage';
import { DashboardPage } from '@/pages/backoffice/DashboardPage';
import { HomeRedirect } from '@/pages/backoffice/HomeRedirect';
import { OnboardingPage } from '@/pages/backoffice/OnboardingPage';
import { PendingPage } from '@/pages/backoffice/PendingPage';
import { SeriesPage } from '@/pages/backoffice/SeriesPage';
import { SettingsPage } from '@/pages/backoffice/SettingsPage';
import { TeachingEditPage } from '@/pages/backoffice/TeachingEditPage';
import { TeachingsPage } from '@/pages/backoffice/TeachingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { ProfilePage } from '@/pages/ProfilePage';

export const router = createBrowserRouter([
  {
    element: <GuestOnly />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/register', element: <RegisterPage /> },
        ],
      },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      { path: '/', element: <HomeRedirect /> },
      { path: '/onboarding', element: <OnboardingPage /> },
      {
        path: '/o/:orgId',
        element: <BackofficeLayout />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'teachings', element: <TeachingsPage /> },
          { path: 'teachings/new', element: <TeachingEditPage /> },
          { path: 'teachings/:teachingId', element: <TeachingEditPage /> },
          { path: 'series', element: <SeriesPage /> },
          { path: 'comments', element: <CommentsPage /> },
          { path: 'pending', element: <PendingPage /> },
          { path: 'branches', element: <BranchesPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: 'profile', element: <ProfilePage /> },
        ],
      },
      {
        element: <RequireSuperAdmin />,
        children: [
          {
            path: '/admin',
            element: <AdminLayout />,
            children: [
              { index: true, element: <Navigate to="/admin/organizations" replace /> },
              { path: 'organizations', element: <AdminOrganizationsPage /> },
              { path: 'organizations/:id', element: <AdminOrganizationDetailPage /> },
              { path: 'countries', element: <AdminCountriesPage /> },
              { path: 'countries/new', element: <AdminCountryEditPage /> },
              { path: 'countries/:id', element: <AdminCountryEditPage /> },
              { path: 'themes', element: <AdminThemesPage /> },
              { path: 'comments', element: <AdminCommentsPage /> },
              { path: 'profile', element: <ProfilePage /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
