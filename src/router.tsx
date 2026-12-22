import { createBrowserRouter, Navigate } from 'react-router';
import { GuestOnly, RequireAuth, RequireSuperAdmin } from '@/auth/guards';
import { AdminLayout } from '@/layouts/AdminLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { BackofficeLayout } from '@/layouts/BackofficeLayout';
import { AdminPushPage } from '@/pages/admin/AdminPushPage';
import { AdminCommunicationsPage } from '@/pages/admin/AdminCommunicationsPage';
import { AdminAuditLogsPage } from '@/pages/admin/AdminAuditLogsPage';
import { AdminCommentsPage } from '@/pages/admin/AdminCommentsPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminFeaturedPage } from '@/pages/admin/AdminFeaturedPage';
import { AdminTeachingsPage } from '@/pages/admin/AdminTeachingsPage';
import { AdminTestimoniesPage } from '@/pages/admin/AdminTestimoniesPage';
import { AdminIntercessorsPage } from '@/pages/admin/AdminIntercessorsPage';
import { AdminPrayerTestimoniesPage } from '@/pages/admin/AdminPrayerTestimoniesPage';
import { AdminPrayerWallPage } from '@/pages/admin/AdminPrayerWallPage';
import { AdminLivesReviewPage } from '@/pages/admin/AdminLivesReviewPage';
import { AdminUserDetailPage } from '@/pages/admin/AdminUserDetailPage';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';
import { AdminCountriesPage } from '@/pages/admin/AdminCountriesPage';
import { AdminCountryEditPage } from '@/pages/admin/AdminCountryEditPage';
import { AdminOrganizationDetailPage } from '@/pages/admin/AdminOrganizationDetailPage';
import { AdminOrganizationsPage } from '@/pages/admin/AdminOrganizationsPage';
import { AdminThemesPage } from '@/pages/admin/AdminThemesPage';
import { AdminWithdrawalsPage } from '@/pages/admin/AdminWithdrawalsPage';
import { AdminShopPage } from '@/pages/admin/AdminShopPage';
import { AdminTransactionsPage } from '@/pages/admin/AdminTransactionsPage';
import { AdminFinanceReportPage } from '@/pages/admin/AdminFinanceReportPage';
import { AdminNeedsPage } from '@/pages/admin/AdminNeedsPage';
import { AdminServantsPage } from '@/pages/admin/AdminServantsPage';
import { AdminServantTypesPage } from '@/pages/admin/AdminServantTypesPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ActivityPage } from '@/pages/backoffice/ActivityPage';
import { AudiencePage } from '@/pages/backoffice/AudiencePage';
import { BranchesPage } from '@/pages/backoffice/BranchesPage';
import { CommentsPage } from '@/pages/backoffice/CommentsPage';
import { DashboardPage } from '@/pages/backoffice/DashboardPage';
import { HomeRedirect } from '@/pages/backoffice/HomeRedirect';
import { LivesPage } from '@/pages/backoffice/LivesPage';
import { MediaLibraryPage } from '@/pages/backoffice/MediaLibraryPage';
import { OnboardingPage } from '@/pages/backoffice/OnboardingPage';
import { PrayersPage } from '@/pages/backoffice/PrayersPage';
import { PendingPage } from '@/pages/backoffice/PendingPage';
import { SeedsPage } from '@/pages/backoffice/SeedsPage';
import { SeriesPage } from '@/pages/backoffice/SeriesPage';
import { ImportPage } from '@/pages/backoffice/ImportPage';
import { ShopPage } from '@/pages/backoffice/ShopPage';
import { ShopProductPage } from '@/pages/backoffice/ShopProductPage';
import { SettingsPage } from '@/pages/backoffice/SettingsPage';
import { TeachingEditPage } from '@/pages/backoffice/TeachingEditPage';
import { NewTeachingPage } from '@/pages/backoffice/NewTeachingPage';
import { TeachingsPage } from '@/pages/backoffice/TeachingsPage';
import { TeamPage } from '@/pages/backoffice/TeamPage';
import { TestimoniesPage } from '@/pages/backoffice/TestimoniesPage';
import { VerificationPage } from '@/pages/backoffice/VerificationPage';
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
    // Pages ouvertes depuis un lien d'e-mail : accessibles connecté ou non
    element: <AuthLayout />,
    children: [
      { path: '/mot-de-passe-oublie', element: <ForgotPasswordPage /> },
      { path: '/reinitialiser', element: <ResetPasswordPage /> },
      { path: '/verifier-email', element: <VerifyEmailPage /> },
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
          { path: 'teachings/new', element: <NewTeachingPage /> },
          { path: 'teachings/:teachingId', element: <TeachingEditPage /> },
          { path: 'series', element: <SeriesPage /> },
          { path: 'import', element: <ImportPage /> },
          { path: 'lives', element: <LivesPage /> },
          { path: 'audience', element: <AudiencePage /> },
          { path: 'seeds', element: <SeedsPage /> },
          { path: 'shop', element: <ShopPage /> },
          { path: 'shop/products/new', element: <ShopProductPage /> },
          { path: 'shop/products/:productId', element: <ShopProductPage /> },
          { path: 'media', element: <MediaLibraryPage /> },
          { path: 'team', element: <TeamPage /> },
          { path: 'activity', element: <ActivityPage /> },
          { path: 'comments', element: <CommentsPage /> },
          { path: 'testimonies', element: <TestimoniesPage /> },
          { path: 'prayers', element: <PrayersPage /> },
          { path: 'pending', element: <PendingPage /> },
          { path: 'branches', element: <BranchesPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: 'verification', element: <VerificationPage /> },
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
              { index: true, element: <Navigate to="/admin/dashboard" replace /> },
              { path: 'dashboard', element: <AdminDashboardPage /> },
              { path: 'users', element: <AdminUsersPage /> },
              { path: 'users/:id', element: <AdminUserDetailPage /> },
              { path: 'teachings', element: <AdminTeachingsPage /> },
              { path: 'featured', element: <AdminFeaturedPage /> },
              { path: 'audit-logs', element: <AdminAuditLogsPage /> },
              { path: 'communications', element: <AdminCommunicationsPage /> },
              { path: 'push', element: <AdminPushPage /> },
              { path: 'organizations', element: <AdminOrganizationsPage /> },
              { path: 'organizations/:id', element: <AdminOrganizationDetailPage /> },
              { path: 'withdrawals', element: <AdminWithdrawalsPage /> },
              { path: 'transactions', element: <AdminTransactionsPage /> },
              { path: 'finance', element: <AdminFinanceReportPage /> },
              { path: 'shop', element: <AdminShopPage /> },
              { path: 'countries', element: <AdminCountriesPage /> },
              { path: 'countries/new', element: <AdminCountryEditPage /> },
              { path: 'countries/:id', element: <AdminCountryEditPage /> },
              { path: 'themes', element: <AdminThemesPage /> },
              { path: 'needs', element: <AdminNeedsPage /> },
              { path: 'comments', element: <AdminCommentsPage /> },
              { path: 'testimonies', element: <AdminTestimoniesPage /> },
              { path: 'prayer-wall', element: <AdminPrayerWallPage /> },
              { path: 'prayer-testimonies', element: <AdminPrayerTestimoniesPage /> },
              { path: 'intercessors', element: <AdminIntercessorsPage /> },
              { path: 'servants', element: <AdminServantsPage /> },
              { path: 'servant-types', element: <AdminServantTypesPage /> },
              { path: 'lives', element: <AdminLivesReviewPage /> },
              { path: 'profile', element: <ProfilePage /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
