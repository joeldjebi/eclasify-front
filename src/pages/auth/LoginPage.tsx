import { Anchor, Button, PasswordInput, Stack, Tabs, Text, TextInput } from "@mantine/core";
import { IconKey, IconMail } from "@tabler/icons-react";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { appArea } from "@/area";
import { useAuth } from "@/auth/AuthContext";
import { useT } from "@/i18n";
import { notifyError } from "@/utils/notify";
import { EmailCodeAuth } from "./EmailCodeAuth";

export function LoginPage() {
  const { loginWithEmail } = useAuth();
  const navigate = useNavigate();
  const { t } = useT();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const done = () => navigate(from, { replace: true });

  const passwordForm = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setLoading(true);
        loginWithEmail(email, password)
          .then(done)
          .catch(notifyError)
          .finally(() => setLoading(false));
      }}
    >
      <Stack>
        <TextInput
          label={t("auth.email")}
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
          autoComplete="email"
        />
        <PasswordInput
          label={t("auth.password")}
          required
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
          autoComplete="current-password"
        />
        <Anchor component={Link} to="/mot-de-passe-oublie" size="sm" ta="right">
          {t("auth.forgotLink")}
        </Anchor>
        <Button type="submit" loading={loading}>
          {t("auth.signIn")}
        </Button>
      </Stack>
    </form>
  );

  // Console Super Admin : connexion par e-mail et mot de passe uniquement
  if (appArea === "admin") return passwordForm;

  return (
    <Tabs defaultValue="code">
      <Tabs.List grow mb="lg">
        <Tabs.Tab value="code" leftSection={<IconMail size={16} />}>
          {t("auth.codeTab")}
        </Tabs.Tab>
        <Tabs.Tab value="password" leftSection={<IconKey size={16} />}>
          {t("auth.passwordTab")}
        </Tabs.Tab>
      </Tabs.List>

      <Tabs.Panel value="code">
        <EmailCodeAuth onDone={done} intro={t("auth.code.intro")} />
      </Tabs.Panel>

      <Tabs.Panel value="password">{passwordForm}</Tabs.Panel>

      <Text size="sm" ta="center" mt="lg">
        {t("auth.noAccount")}{" "}
        <Anchor component={Link} to="/register">
          {t("auth.registerMinistry")}
        </Anchor>
      </Text>
    </Tabs>
  );
}
