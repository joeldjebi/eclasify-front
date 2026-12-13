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
import { notifyError } from "@/utils/notify";

export function LoginPage() {
  const { loginWithEmail, requestOtp, verifyOtp } = useAuth();
  const navigate = useNavigate();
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
          Téléphone
        </Tabs.Tab>
        <Tabs.Tab value="email" leftSection={<IconMail size={16} />}>
          E-mail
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
                Recevoir un code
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
                Saisissez le code envoyé au <b>{otpSentTo}</b>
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
                Se connecter
              </Button>
              <Anchor
                component="button"
                type="button"
                size="sm"
                onClick={() => setOtpSentTo(null)}
              >
                Changer de numéro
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
              label="E-mail"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.currentTarget.value)}
              autoComplete="email"
            />
            <PasswordInput
              label="Mot de passe"
              required
              value={password}
              onChange={(e) => setPassword(e.currentTarget.value)}
              autoComplete="current-password"
            />
            <Button type="submit" loading={loading}>
              Se connecter
            </Button>
          </Stack>
        </form>
      </Tabs.Panel>

      {appArea !== "admin" && (
        <Text size="sm" ta="center" mt="lg">
          Pas encore de compte ?{" "}
          <Anchor component={Link} to="/register">
            Inscrire mon ministère
          </Anchor>
        </Text>
      )}
    </Tabs>
  );
}
