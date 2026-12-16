import {
  Anchor,
  Button,
  PasswordInput,
  PinInput,
  Stack,
  Tabs,
  Text,
  TextInput,
} from "@mantine/core";
import { IconDeviceMobile, IconMail } from "@tabler/icons-react";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { appArea } from "@/area";
import { useAuth } from "@/auth/AuthContext";
import { PhoneInput } from "@/components/PhoneInput";
import { useT } from "@/i18n";
import { notifyError } from "@/utils/notify";

export function LoginPage() {
  const { loginWithEmail, requestOtp, verifyOtp } = useAuth();
  const navigate = useNavigate();
  const { t, tr } = useT();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [country, setCountry] = useState("CI");
  const [phone, setPhone] = useState("");
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setLoading(true);
    try {
      await action();
    } catch (error) {
      notifyError(error);
    } finally {
      setLoading(false);
    }
  };

  const done = () => navigate(from, { replace: true });

  return (
    <Tabs defaultValue="phone">
      <Tabs.List grow mb="lg">
        <Tabs.Tab value="phone" leftSection={<IconDeviceMobile size={16} />}>
          {t("auth.phoneTab")}
        </Tabs.Tab>
        <Tabs.Tab value="email" leftSection={<IconMail size={16} />}>
          {t("auth.emailTab")}
        </Tabs.Tab>
      </Tabs.List>

      <Tabs.Panel value="phone">
        {!otpSentTo ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                const res = await requestOtp(country, phone);
                setOtpSentTo(res.phone);
              });
            }}
          >
            <Stack>
              <PhoneInput
                country={country}
                phone={phone}
                onCountryChange={setCountry}
                onPhoneChange={setPhone}
              />
              <Button type="submit" loading={loading} disabled={!phone}>
                {t("auth.getCode")}
              </Button>
            </Stack>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await verifyOtp(country, phone, code);
                done();
              });
            }}
          >
            <Stack align="center">
              <Text size="sm" ta="center">
                {tr("auth.codeSentTo", { phone: <b>{otpSentTo}</b> })}
              </Text>
              <PinInput
                length={4}
                type="number"
                value={code}
                onChange={setCode}
                oneTimeCode
                autoFocus
              />
              <Button
                type="submit"
                fullWidth
                loading={loading}
                disabled={code.length !== 4}
              >
                {t("auth.signIn")}
              </Button>
              <Anchor
                component="button"
                type="button"
                size="sm"
                onClick={() => setOtpSentTo(null)}
              >
                {t("auth.changeNumber")}
              </Anchor>
            </Stack>
          </form>
        )}
      </Tabs.Panel>

      <Tabs.Panel value="email">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await loginWithEmail(email, password);
              done();
            });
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
      </Tabs.Panel>

      {appArea !== "admin" && (
        <Text size="sm" ta="center" mt="lg">
          {t("auth.noAccount")}{" "}
          <Anchor component={Link} to="/register">
            {t("auth.registerMinistry")}
          </Anchor>
        </Text>
      )}
    </Tabs>
  );
}
