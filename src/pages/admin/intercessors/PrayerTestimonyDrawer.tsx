import { Alert, Button, Card, Drawer, Group, Modal, Stack, Text, Textarea } from "@mantine/core";
import { modals } from "@mantine/modals";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  type AdminPrayerTestimony,
  adminPrayerTestimoniesKey,
  moderatePrayerTestimony,
  prayerTestimonyStatus,
  setPrayerTestimonyVisibility,
} from "@/api/intercessors";
import { PRAYER_KEY } from "@/api/prayer";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTime, formatDuration } from "@/utils/format";
import { notifyError, notifySuccess } from "@/utils/notify";

type Ask = "reject" | "hide";

const ASK: Record<Ask, { title: string; help: string; confirm: string }> = {
  reject: {
    title: "Refuser ce témoignage",
    help: "Le motif est montré au fidèle, qui pourra corriger son texte et le soumettre de nouveau.",
    confirm: "Refuser",
  },
  hide: {
    title: "Masquer ce témoignage",
    help: "Il disparaît de la page des intercesseurs. Vous pourrez le rétablir.",
    confirm: "Masquer",
  },
};

/** Détail d'un témoignage d'exaucement et décisions du Super Admin (chacune confirmée). */
export function PrayerTestimonyDrawer({
  item,
  onChange,
  onClose,
}: {
  item: AdminPrayerTestimony | null;
  onChange: (t: AdminPrayerTestimony) => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [ask, setAsk] = useState<Ask | null>(null);
  const [reason, setReason] = useState("");

  const done = async (t: AdminPrayerTestimony, message: string) => {
    notifySuccess(message);
    setAsk(null);
    setReason("");
    onChange(t);
    await queryClient.invalidateQueries({ queryKey: adminPrayerTestimoniesKey });
    await queryClient.invalidateQueries({ queryKey: [PRAYER_KEY, "admin-stats"] });
  };

  const run = useMutation({
    mutationFn: (v:
      | { kind: "moderate"; status: "APPROVED" | "REJECTED"; reason?: string }
      | { kind: "visibility"; hidden: boolean; reason?: string }) => {
      const id = (item as AdminPrayerTestimony).id;
      return v.kind === "moderate"
        ? moderatePrayerTestimony(id, { status: v.status, reason: v.reason })
        : setPrayerTestimonyVisibility(id, { hidden: v.hidden, reason: v.reason });
    },
    onSuccess: (t, v) =>
      done(
        t,
        v.kind === "moderate"
          ? v.status === "APPROVED"
            ? "Témoignage approuvé."
            : "Témoignage refusé."
          : v.hidden
            ? "Témoignage masqué."
            : "Témoignage rétabli.",
      ),
    onError: notifyError,
  });

  const confirm = (title: string, body: string, label: string, onConfirm: () => void) =>
    modals.openConfirmModal({
      title,
      children: <Text size="sm">{body}</Text>,
      centered: true,
      labels: { confirm: label, cancel: "Retour" },
      onConfirm,
    });

  const close = () => {
    setAsk(null);
    setReason("");
  };
  const valid = reason.trim().length >= 3;
  const t = item;

  return (
    <>
      <Drawer
        opened={Boolean(t)}
        onClose={onClose}
        position="right"
        size="lg"
        title={<Text fw={600} fz="lg">Témoignage d’exaucement</Text>}
      >
        {t && (
          <Stack gap="md">
            <Group justify="space-between">
              <Text size="sm" c="dimmed">
                {t.anonymous ? "Anonyme" : t.displayName}
                {t.city ? ` · ${t.city}` : ""} · écrit le {formatDateTime(t.createdAt)}
              </Text>
              {t.status ? (
                <StatusBadge value={prayerTestimonyStatus[t.status]} dot />
              ) : (
                <StatusBadge value={{ label: "Privé", color: "gray" }} dot />
              )}
            </Group>

            {t.media && (
              <Card radius="lg" padding="sm" withBorder data-testid="prayer-testimony-media">
                <Stack gap={6} align={t.media.format === "VIDEO" ? "center" : "stretch"}>
                  <Text size="sm" fw={600}>
                    {t.media.format === "VIDEO" ? "Vidéo" : "Note vocale"}
                    {t.media.durationSec ? ` · ${formatDuration(t.media.durationSec)}` : ""}
                  </Text>
                  {!t.media.url ? (
                    <Text size="sm" c={t.media.status === "FAILED" ? "red" : "dimmed"}>
                      {t.media.status === "FAILED"
                        ? "Le fichier n’a pas pu être traité : refusez ce témoignage en invitant le fidèle à l’enregistrer de nouveau."
                        : "Fichier en préparation : il sera disponible dans un instant."}
                    </Text>
                  ) : t.media.format === "VIDEO" ? (
                    <video
                      src={t.media.url}
                      controls
                      playsInline
                      preload="metadata"
                      style={{ width: "100%", maxWidth: 260, aspectRatio: "9 / 16", background: "#000", borderRadius: 12, objectFit: "contain" }}
                    />
                  ) : (
                    <audio src={t.media.url} controls preload="metadata" style={{ width: "100%" }} />
                  )}
                </Stack>
              </Card>
            )}

            {t.text && <Text style={{ whiteSpace: "pre-wrap" }}>{t.text}</Text>}

            <Text size="sm" c="dimmed">
              {t.intercessorsCount} intercesseur(s) ont prié pour ce sujet.
              {t.pendingReports > 0 ? ` ${t.pendingReports} signalement(s) en attente.` : ""}
            </Text>

            {t.status === "REJECTED" && t.rejectionReason && (
              <Alert color="red" variant="light" title="Motif du refus">
                {t.rejectionReason}
              </Alert>
            )}
            {t.hidden && (
              <Alert
                color="orange"
                variant="light"
                title={t.hiddenByAdmin ? "Masqué par vous" : "Masqué automatiquement"}
              >
                {t.hiddenReason ?? "Après plusieurs signalements."}
                {t.hiddenAt ? ` (${formatDateTime(t.hiddenAt)})` : ""}
              </Alert>
            )}
            {t.status === null && (
              <Alert color="gray" variant="light">
                Le fidèle n’a pas accepté la publication : ce témoignage reste privé.
              </Alert>
            )}

            <Group>
              {t.status === "PENDING" && (
                <>
                  <Button
                    loading={run.isPending}
                    onClick={() =>
                      confirm(
                        "Approuver ce témoignage ?",
                        "Il sera publié sur la page des intercesseurs qui ont prié pour ce sujet.",
                        "Approuver",
                        () => run.mutate({ kind: "moderate", status: "APPROVED" }),
                      )
                    }
                  >
                    Approuver
                  </Button>
                  <Button variant="light" color="red" onClick={() => setAsk("reject")}>
                    Refuser
                  </Button>
                </>
              )}
              {t.status === "APPROVED" &&
                (t.hidden ? (
                  <Button
                    loading={run.isPending}
                    onClick={() =>
                      confirm(
                        "Rétablir ce témoignage ?",
                        "Il sera de nouveau visible sur la page des intercesseurs.",
                        "Rétablir",
                        () => run.mutate({ kind: "visibility", hidden: false }),
                      )
                    }
                  >
                    Rétablir
                  </Button>
                ) : (
                  <Button variant="light" color="red" onClick={() => setAsk("hide")}>
                    Masquer
                  </Button>
                ))}
            </Group>
          </Stack>
        )}
      </Drawer>

      <Modal opened={Boolean(ask)} onClose={close} title={ask ? ASK[ask].title : ""} centered>
        {ask && (
          <Stack>
            <Text size="sm" c="dimmed">
              {ASK[ask].help}
            </Text>
            <Textarea
              label="Motif"
              required
              autosize
              minRows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.currentTarget.value)}
              error={reason.length > 0 && !valid ? "3 caractères au moins." : undefined}
            />
            <Group justify="flex-end">
              <Button variant="default" onClick={close}>
                Retour
              </Button>
              <Button
                color="red"
                disabled={!valid}
                loading={run.isPending}
                onClick={() =>
                  run.mutate(
                    ask === "reject"
                      ? { kind: "moderate", status: "REJECTED", reason: reason.trim() }
                      : { kind: "visibility", hidden: true, reason: reason.trim() },
                  )
                }
              >
                {ASK[ask].confirm}
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </>
  );
}
