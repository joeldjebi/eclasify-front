import { Button, Center, Stack, Text, Title } from "@mantine/core";
import { Navigate } from "react-router";
import { appArea } from "@/area";
import { useMyOrganizations } from "@/api/hooks";
import { useAuth } from "@/auth/AuthContext";
import { BrandLogo } from "@/components/BrandLogo";
import { ErrorState, LoadingState } from "@/components/LoadingState";

/** Après connexion : console Super Admin, inscription du ministère, ou première organisation. */
export function HomeRedirect() {
  const { user, logout } = useAuth();
  const mine = useMyOrganizations();
  // Sous-domaine Super Admin : seule la console est servie
  if (appArea === "admin") {
    if (user?.isSuperAdmin) return <Navigate to="/admin" replace />;
    return (
      <Center mih="100vh">
        <Stack align="center" gap="sm" maw={420} ta="center">
          <BrandLogo width={144} badge="Super Admin" />
          <Title mt="md" order={3}>Accès réservé</Title>
          <Text c="dimmed">
            Cet espace est réservé à l’équipe Eclesify. Les églises se
            connectent sur le back-office.
          </Text>
          <Button variant="light" onClick={() => void logout()}>
            Se déconnecter
          </Button>
        </Stack>
      </Center>
    );
  }
  if (user?.isSuperAdmin && appArea === "all")
    return <Navigate to="/admin" replace />;
  if (mine.isLoading) return <LoadingState />;
  if (mine.error) return <ErrorState error={mine.error} />;
  if (!mine.data?.length) return <Navigate to="/onboarding" replace />;
  return <Navigate to={`/o/${mine.data[0].id}`} replace />;
}
