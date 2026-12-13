import { Navigate, Outlet, useLocation } from "react-router";
import { LoadingState } from "@/components/LoadingState";
import { appArea } from "@/area";
import { useAuth } from "./AuthContext";

/** Pages réservées aux personnes connectées. */
export function RequireAuth() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <LoadingState />;
  if (!user)
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** Console réservée au Super Admin (et absente du sous-domaine du back-office). */
export function RequireSuperAdmin() {
  const { user } = useAuth();
  if (appArea === "backoffice" || !user?.isSuperAdmin)
    return <Navigate to="/" replace />;
  return <Outlet />;
}

/** Pages de connexion : inutiles si déjà connecté. */
export function GuestOnly() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <LoadingState />;
  if (user)
    return (
      <Navigate
        to={user.isSuperAdmin && appArea !== "backoffice" ? "/admin" : "/"}
        replace
      />
    );
  return <Outlet />;
}
