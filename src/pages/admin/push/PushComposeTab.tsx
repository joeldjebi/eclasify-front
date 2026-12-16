import {
  Box,
  Button,
  Card,
  Group,
  Select,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
  ThemeIcon,
} from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { modals } from "@mantine/modals";
import { IconBell, IconSend } from "@tabler/icons-react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { api } from "@/api/client";
import {
  type PushAudience,
  type PushAudienceSummary,
  type PushCampaign,
  pushKey,
} from "@/api/push";
import type { AdminOrganization, Country, Paginated } from "@/api/types";
import { notifyError, notifySuccess } from "@/utils/notify";
import {
  BODY_MAX,
  buildRoute,
  describePushAudience,
  LINK_OPTIONS,
  type LinkKind,
  ROUTE_PATTERN,
  TEST_TIMEOUT_MS,
  TITLE_MAX,
} from "./constants";
import { PushAudiencePicker } from "./PushAudiencePicker";
import { PushPreview } from "./PushPreview";

function Step({
  n,
  title,
  hint,
  children,
}: {
  n: number;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <Card component="section" aria-labelledby={`push-step-${n}`} padding="lg">
      <Stack gap="md">
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon size={28} radius="xl" variant="light" aria-hidden>
            <Text fw={700} size="sm">
              {n}
            </Text>
          </ThemeIcon>
          <div>
            <Text id={`push-step-${n}`} fw={600} fz="lg" lh={1.2}>
              {title}
            </Text>
            {hint && (
              <Text size="xs" c="dimmed">
                {hint}
              </Text>
            )}
          </div>
        </Group>
        {children}
      </Stack>
    </Card>
  );
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n > 1 ? many : one}`;
/** Africa/Abidjan = UTC+0 toute l'année : l'heure saisie est directement l'instant UTC. */
const tooSoon = (local: string) => new Date(`${local}:00Z`).getTime() < Date.now() + 60_000;
const toInstant = (local: string) => new Date(`${local}:00Z`).toISOString();
const nowAbidjan = () =>
  new Date(Date.now() + 5 * 60_000).toISOString().slice(0, 16);

/** Composition : audience, message, programmation, aperçu et envoi. */
export function PushComposeTab({
  available,
  onSent,
}: {
  available: boolean;
  onSent: () => void;
}) {
  const queryClient = useQueryClient();
  const [audience, setAudience] = useState<PushAudience>({ mode: "all" });
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [linkKind, setLinkKind] = useState<LinkKind>("none");
  const [linkValue, setLinkValue] = useState("");
  const [lang, setLang] = useState<string>("all");
  const [scheduled, setScheduled] = useState(false);
  const [when, setWhen] = useState(nowAbidjan);

  const [debounced] = useDebouncedValue({ audience, lang }, 300);
  const needsUsers = audience.mode === "users" && !audience.userIds?.length;
  const countries = useQuery({
    queryKey: ["admin", "countries"],
    queryFn: () => api.get<Country[]>("/admin/countries"),
    staleTime: 5 * 60_000,
  });
  const orgs = useQuery({
    queryKey: ["admin", "push", "orgs"],
    queryFn: () =>
      api.get<Paginated<AdminOrganization>>("/admin/organizations", {
        limit: 100,
        sort: "name",
        order: "asc",
      }),
    staleTime: 5 * 60_000,
    enabled: linkKind === "church",
  });
  const summary = useQuery({
    queryKey: [...pushKey, "audience", debounced],
    queryFn: () =>
      api.post<PushAudienceSummary>("/admin/push/audience", {
        audience: debounced.audience,
        lang: debounced.lang === "all" ? undefined : debounced.lang,
      }),
    placeholderData: keepPreviousData,
    enabled: !(
      debounced.audience.mode === "users" && !debounced.audience.userIds?.length
    ),
  });

  const route = buildRoute(linkKind, linkValue);
  const needsValue = [
    "teaching",
    "series",
    "church",
    "live",
    "custom",
  ].includes(linkKind);
  const routeError =
    needsValue && linkValue.trim() && !ROUTE_PATTERN.test(route ?? "")
      ? "Identifiant ou route invalide."
      : null;
  const imageError =
    imageUrl.trim() && !/^https:\/\/\S+$/i.test(imageUrl.trim())
      ? "L’image doit être une adresse https."
      : null;
  const whenError =
    scheduled && tooSoon(when)
      ? "Choisissez une date dans le futur."
      : null;
  const ready =
    title.trim() &&
    body.trim() &&
    !routeError &&
    !imageError &&
    !whenError &&
    (!needsValue || route) &&
    available;
  const devices = needsUsers ? 0 : (summary.data?.devices ?? 0);
  const recipients = needsUsers ? 0 : (summary.data?.recipients ?? 0);

  const message = {
    title: title.trim(),
    body: body.trim(),
    imageUrl: imageUrl.trim() || undefined,
    route,
    lang: lang === "all" ? undefined : lang,
  };
  const test = useMutation({
    mutationFn: () =>
      api.post<{ sent: number; failed: number }>("/admin/push/test", message, {
        timeoutMs: TEST_TIMEOUT_MS,
      }),
    onSuccess: (r) =>
      notifySuccess(
        `Test envoyé à ${plural(r.sent, "appareil", "appareils")} de votre compte.`,
      ),
    onError: notifyError,
  });
  const send = useMutation({
    mutationFn: () =>
      api.post<PushCampaign>("/admin/push/campaigns", {
        ...message,
        audience,
        scheduledAt: scheduled ? toInstant(when) : undefined,
      }),
    onSuccess: async () => {
      notifySuccess(
        scheduled
          ? "Notification programmée."
          : "Notification en file : l’envoi se fait en arrière-plan.",
      );
      setTitle("");
      setBody("");
      setImageUrl("");
      setLinkKind("none");
      setLinkValue("");
      setScheduled(false);
      await queryClient.invalidateQueries({ queryKey: pushKey });
      onSent();
    },
    onError: notifyError,
  });

  const names = Object.fromEntries(
    (countries.data ?? []).map((c) => [c.iso2, c.name]),
  );
  const confirm = () =>
    modals.openConfirmModal({
      title: scheduled
        ? "Programmer cette notification ?"
        : "Envoyer cette notification ?",
      centered: true,
      children: (
        <Stack gap="xs">
          <Text fw={600} size="sm">
            {title.trim()}
          </Text>
          <Text size="sm">
            Audience : {describePushAudience(audience, names)}
          </Text>
          <Text size="sm" fw={600}>
            {plural(recipients, "fidèle", "fidèles")} ·{" "}
            {plural(devices, "appareil", "appareils")}
          </Text>
          {scheduled && (
            <Text size="sm">
              Envoi le {when.replace("T", " à ")} (Africa/Abidjan)
            </Text>
          )}
          <Text size="xs" c="dimmed">
            L’envoi se fait par lots, en arrière-plan. Une notification partie
            ne peut pas être rappelée.
          </Text>
        </Stack>
      ),
      labels: {
        confirm: scheduled
          ? "Programmer"
          : `Envoyer à ${plural(recipients, "fidèle", "fidèles")}`,
        cancel: "Revenir",
      },
      onConfirm: () => send.mutate(),
    });

  return (
    <Group align="flex-start" gap="lg" wrap="wrap">
      <Stack gap="lg" style={{ flex: "1 1 480px", minWidth: 0 }}>
        <Step
          n={1}
          title="Destinataires"
          hint="Seuls les fidèles avec au moins un appareil et qui acceptent les notifications sont comptés."
        >
          <PushAudiencePicker value={audience} onChange={setAudience} />
          <Box
            role="status"
            aria-live="polite"
            p="sm"
            style={{
              borderRadius: 8,
              background: "var(--mantine-color-default-hover)",
            }}
          >
            <Text size="sm" fw={600}>
              {needsUsers
                ? "Aucun fidèle choisi"
                : summary.data
                  ? `${plural(recipients, "fidèle", "fidèles")} · ${plural(devices, "appareil", "appareils")}`
                  : "…"}
            </Text>
            {summary.data && !needsUsers && (
              <Text size="xs" c="dimmed">
                iOS : {summary.data.platforms.IOS ?? 0} · Android :{" "}
                {summary.data.platforms.ANDROID ?? 0}
                {summary.data.sample.length
                  ? ` · ex. ${summary.data.sample.join(", ")}`
                  : ""}
              </Text>
            )}
          </Box>
        </Step>
        <Step
          n={2}
          title="Message"
          hint="Variables : {prenom} et {nom}, remplacées pour chaque fidèle."
        >
          <TextInput
            label="Titre"
            maxLength={TITLE_MAX}
            value={title}
            onChange={(e) => setTitle(e.currentTarget.value)}
            rightSectionWidth={56}
            rightSection={
              <Text size="xs" c="dimmed">
                {title.length}/{TITLE_MAX}
              </Text>
            }
          />
          <Textarea
            label="Message"
            autosize
            minRows={3}
            maxRows={8}
            maxLength={BODY_MAX}
            value={body}
            onChange={(e) => setBody(e.currentTarget.value)}
            description={`${body.length}/${BODY_MAX}`}
            placeholder="Bonjour {prenom}, un nouveau message est disponible…"
          />
          <TextInput
            label="Image (facultatif)"
            placeholder="https://…"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.currentTarget.value)}
            error={imageError}
          />
          <Select
            label="Au toucher, ouvrir"
            allowDeselect={false}
            value={linkKind}
            onChange={(v) => {
              setLinkKind((v as LinkKind) ?? "none");
              setLinkValue("");
            }}
            data={LINK_OPTIONS}
          />
          {linkKind === "church" ? (
            <Select
              label="Église / ministère"
              searchable
              placeholder="Choisir"
              value={linkValue || null}
              onChange={(v) => setLinkValue(v ?? "")}
              data={(orgs.data?.items ?? []).map((o) => ({
                value: o.slug,
                label: o.acronym ? `${o.acronym} — ${o.name}` : o.name,
              }))}
            />
          ) : (
            needsValue && (
              <TextInput
                label={linkKind === "custom" ? "Route" : "Identifiant"}
                placeholder={
                  linkKind === "custom"
                    ? "eclesify://app/…"
                    : "Identifiant (UUID) du contenu"
                }
                value={linkValue}
                onChange={(e) => setLinkValue(e.currentTarget.value)}
                error={routeError}
              />
            )
          )}
          <Select
            label="Langue"
            description="Ne notifie que les appareils réglés dans cette langue."
            allowDeselect={false}
            value={lang}
            onChange={(v) => setLang(v ?? "all")}
            data={[
              { value: "all", label: "Toutes les langues" },
              { value: "fr", label: "Français" },
              { value: "en", label: "Anglais" },
            ]}
          />
        </Step>
        <Step n={3} title="Envoi">
          <Switch
            label="Programmer l’envoi"
            checked={scheduled}
            onChange={(e) => setScheduled(e.currentTarget.checked)}
          />
          {scheduled && (
            <TextInput
              type="datetime-local"
              label="Date et heure (Africa/Abidjan)"
              value={when}
              onChange={(e) => setWhen(e.currentTarget.value)}
              error={whenError}
            />
          )}
        </Step>
      </Stack>
      <Box
        style={{
          flex: "1 1 340px",
          maxWidth: 460,
          position: "sticky",
          top: 16,
        }}
      >
        <Text fw={600} fz="lg" mb={8}>
          Aperçu
        </Text>
        <PushPreview title={title} body={body} imageUrl={imageUrl} />
        <Group mt="lg" gap="sm" wrap="wrap">
          <Button
            variant="default"
            leftSection={<IconBell size={16} />}
            loading={test.isPending}
            disabled={!ready || send.isPending}
            onClick={() => test.mutate()}
          >
            M’envoyer un test
          </Button>
          <Button
            leftSection={<IconSend size={16} />}
            loading={send.isPending}
            disabled={!ready || devices === 0 || test.isPending}
            onClick={confirm}
          >
            {scheduled ? "Programmer" : "Envoyer"}
          </Button>
        </Group>
        {!ready && (
          <Text size="xs" c="dimmed" mt="xs">
            Renseignez le titre et le message pour envoyer.
          </Text>
        )}
      </Box>
    </Group>
  );
}
