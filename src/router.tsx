import { createBrowserRouter, Navigate } from 'react-router';
import { GuestOnly, RequireAuth, RequireSuperAdmin } from '@/auth/guards';
import { RouteFallback } from '@/components/RouteFallback';
import { lazyRoute } from '@/utils/lazyRoute';

export const router = createBrowserRouter([
  {
    // Racine sans chemin : repli affiché pendant le chargement initial des pages paresseuses
    HydrateFallback: RouteFallback,
    children: [
  {
    element: <GuestOnly />,
    children: [
      {
        lazy: lazyRoute(() => import('@/layouts/AuthLayout'), 'AuthLayout'),
        children: [
          { path: '/login', lazy: lazyRoute(() => import('@/pages/auth/LoginPage'), 'LoginPage') },
          { path: '/register', lazy: lazyRoute(() => import('@/pages/auth/RegisterPage'), 'RegisterPage') },
        ],
      },
    ],
  },
  {
    // Pages ouvertes depuis un lien d'e-mail : accessibles connecté ou non
    lazy: lazyRoute(() => import('@/layouts/AuthLayout'), 'AuthLayout'),
    children: [
      { path: '/mot-de-passe-oublie', lazy: lazyRoute(() => import('@/pages/auth/ForgotPasswordPage'), 'ForgotPasswordPage') },
      { path: '/reinitialiser', lazy: lazyRoute(() => import('@/pages/auth/ResetPasswordPage'), 'ResetPasswordPage') },
      { path: '/verifier-email', lazy: lazyRoute(() => import('@/pages/auth/VerifyEmailPage'), 'VerifyEmailPage') },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      { path: '/', lazy: lazyRoute(() => import('@/pages/backoffice/HomeRedirect'), 'HomeRedirect') },
      { path: '/onboarding', lazy: lazyRoute(() => import('@/pages/backoffice/OnboardingPage'), 'OnboardingPage') },
      {
        path: '/o/:orgId',
        lazy: lazyRoute(() => import('@/layouts/BackofficeLayout'), 'BackofficeLayout'),
        children: [
          { index: true, lazy: lazyRoute(() => import('@/pages/backoffice/DashboardPage'), 'DashboardPage') },
          { path: 'teachings', lazy: lazyRoute(() => import('@/pages/backoffice/TeachingsPage'), 'TeachingsPage') },
          { path: 'teachings/new', lazy: lazyRoute(() => import('@/pages/backoffice/NewTeachingPage'), 'NewTeachingPage') },
          { path: 'teachings/:teachingId', lazy: lazyRoute(() => import('@/pages/backoffice/TeachingEditPage'), 'TeachingEditPage') },
          { path: 'series', lazy: lazyRoute(() => import('@/pages/backoffice/SeriesPage'), 'SeriesPage') },
          { path: 'import', lazy: lazyRoute(() => import('@/pages/backoffice/ImportPage'), 'ImportPage') },
          { path: 'lives', lazy: lazyRoute(() => import('@/pages/backoffice/LivesPage'), 'LivesPage') },
          { path: 'audience', lazy: lazyRoute(() => import('@/pages/backoffice/AudiencePage'), 'AudiencePage') },
          { path: 'seeds', lazy: lazyRoute(() => import('@/pages/backoffice/SeedsPage'), 'SeedsPage') },
          { path: 'shop', lazy: lazyRoute(() => import('@/pages/backoffice/ShopPage'), 'ShopPage') },
          { path: 'shop/products/new', lazy: lazyRoute(() => import('@/pages/backoffice/ShopProductPage'), 'ShopProductPage') },
          { path: 'shop/products/:productId', lazy: lazyRoute(() => import('@/pages/backoffice/ShopProductPage'), 'ShopProductPage') },
          { path: 'media', lazy: lazyRoute(() => import('@/pages/backoffice/MediaLibraryPage'), 'MediaLibraryPage') },
          { path: 'team', lazy: lazyRoute(() => import('@/pages/backoffice/TeamPage'), 'TeamPage') },
          { path: 'activity', lazy: lazyRoute(() => import('@/pages/backoffice/ActivityPage'), 'ActivityPage') },
          { path: 'comments', lazy: lazyRoute(() => import('@/pages/backoffice/CommentsPage'), 'CommentsPage') },
          { path: 'testimonies', lazy: lazyRoute(() => import('@/pages/backoffice/TestimoniesPage'), 'TestimoniesPage') },
          { path: 'prayers', lazy: lazyRoute(() => import('@/pages/backoffice/PrayersPage'), 'PrayersPage') },
          { path: 'pending', lazy: lazyRoute(() => import('@/pages/backoffice/PendingPage'), 'PendingPage') },
          { path: 'branches', lazy: lazyRoute(() => import('@/pages/backoffice/BranchesPage'), 'BranchesPage') },
          { path: 'settings', lazy: lazyRoute(() => import('@/pages/backoffice/SettingsPage'), 'SettingsPage') },
          { path: 'verification', lazy: lazyRoute(() => import('@/pages/backoffice/VerificationPage'), 'VerificationPage') },
          { path: 'profile', lazy: lazyRoute(() => import('@/pages/ProfilePage'), 'ProfilePage') },
        ],
      },
      {
        element: <RequireSuperAdmin />,
        children: [
          {
            path: '/admin',
            lazy: lazyRoute(() => import('@/layouts/AdminLayout'), 'AdminLayout'),
            children: [
              { index: true, element: <Navigate to="/admin/dashboard" replace /> },
              { path: 'dashboard', lazy: lazyRoute(() => import('@/pages/admin/AdminDashboardPage'), 'AdminDashboardPage') },
              { path: 'users', lazy: lazyRoute(() => import('@/pages/admin/AdminUsersPage'), 'AdminUsersPage') },
              { path: 'users/:id', lazy: lazyRoute(() => import('@/pages/admin/AdminUserDetailPage'), 'AdminUserDetailPage') },
              { path: 'teachings', lazy: lazyRoute(() => import('@/pages/admin/AdminTeachingsPage'), 'AdminTeachingsPage') },
              { path: 'featured', lazy: lazyRoute(() => import('@/pages/admin/AdminFeaturedPage'), 'AdminFeaturedPage') },
              { path: 'audit-logs', lazy: lazyRoute(() => import('@/pages/admin/AdminAuditLogsPage'), 'AdminAuditLogsPage') },
              { path: 'communications', lazy: lazyRoute(() => import('@/pages/admin/AdminCommunicationsPage'), 'AdminCommunicationsPage') },
              { path: 'push', lazy: lazyRoute(() => import('@/pages/admin/AdminPushPage'), 'AdminPushPage') },
              { path: 'organizations', lazy: lazyRoute(() => import('@/pages/admin/AdminOrganizationsPage'), 'AdminOrganizationsPage') },
              { path: 'organizations/:id', lazy: lazyRoute(() => import('@/pages/admin/AdminOrganizationDetailPage'), 'AdminOrganizationDetailPage') },
              { path: 'withdrawals', lazy: lazyRoute(() => import('@/pages/admin/AdminWithdrawalsPage'), 'AdminWithdrawalsPage') },
              { path: 'transactions', lazy: lazyRoute(() => import('@/pages/admin/AdminTransactionsPage'), 'AdminTransactionsPage') },
              { path: 'finance', lazy: lazyRoute(() => import('@/pages/admin/AdminFinanceReportPage'), 'AdminFinanceReportPage') },
              { path: 'shop', lazy: lazyRoute(() => import('@/pages/admin/AdminShopPage'), 'AdminShopPage') },
              { path: 'countries', lazy: lazyRoute(() => import('@/pages/admin/AdminCountriesPage'), 'AdminCountriesPage') },
              { path: 'countries/new', lazy: lazyRoute(() => import('@/pages/admin/AdminCountryEditPage'), 'AdminCountryEditPage') },
              { path: 'countries/:id', lazy: lazyRoute(() => import('@/pages/admin/AdminCountryEditPage'), 'AdminCountryEditPage') },
              { path: 'themes', lazy: lazyRoute(() => import('@/pages/admin/AdminThemesPage'), 'AdminThemesPage') },
              { path: 'needs', lazy: lazyRoute(() => import('@/pages/admin/AdminNeedsPage'), 'AdminNeedsPage') },
              { path: 'comments', lazy: lazyRoute(() => import('@/pages/admin/AdminCommentsPage'), 'AdminCommentsPage') },
              { path: 'testimonies', lazy: lazyRoute(() => import('@/pages/admin/AdminTestimoniesPage'), 'AdminTestimoniesPage') },
              { path: 'prayer-wall', lazy: lazyRoute(() => import('@/pages/admin/AdminPrayerWallPage'), 'AdminPrayerWallPage') },
              { path: 'prayer-testimonies', lazy: lazyRoute(() => import('@/pages/admin/AdminPrayerTestimoniesPage'), 'AdminPrayerTestimoniesPage') },
              { path: 'intercessors', lazy: lazyRoute(() => import('@/pages/admin/AdminIntercessorsPage'), 'AdminIntercessorsPage') },
              { path: 'servants', lazy: lazyRoute(() => import('@/pages/admin/AdminServantsPage'), 'AdminServantsPage') },
              { path: 'servant-types', lazy: lazyRoute(() => import('@/pages/admin/AdminServantTypesPage'), 'AdminServantTypesPage') },
              { path: 'lives', lazy: lazyRoute(() => import('@/pages/admin/AdminLivesReviewPage'), 'AdminLivesReviewPage') },
              { path: 'profile', lazy: lazyRoute(() => import('@/pages/ProfilePage'), 'ProfilePage') },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', lazy: lazyRoute(() => import('@/pages/NotFoundPage'), 'NotFoundPage') },
    ],
  },
]);
