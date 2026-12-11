import { Navigate } from 'react-router';
import { useMyOrganizations } from '@/api/hooks';
import { useAuth } from '@/auth/AuthContext';
import { ErrorState, LoadingState } from '@/components/LoadingState';

/** Après connexion : console Super Admin, inscription du ministère, ou première organisation. */
export function HomeRedirect() {
  const { user } = useAuth();
  const mine = useMyOrganizations();
  if (user?.isSuperAdmin) return <Navigate to="/admin" replace />;
  if (mine.isLoading) return <LoadingState />;
  if (mine.error) return <ErrorState error={mine.error} />;
  if (!mine.data?.length) return <Navigate to="/onboarding" replace />;
  return <Navigate to={`/o/${mine.data[0].id}`} replace />;
}
