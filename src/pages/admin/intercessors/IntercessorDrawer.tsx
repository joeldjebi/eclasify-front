import {
  Alert,
  Anchor,
  Avatar,
  Button,
  Card,
  Divider,
  Drawer,
  Group,
  Modal,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  Textarea,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconAlertCircle } from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import {
  adminIntercessorsKey,
  intercessorStatus,
  kycStatusLabel,
  updateIntercessorStatus,
  useAdminIntercessor,
} from "@/api/intercessors";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTime, formatMoney, fullName } from "@/utils/format";
import { notifyError, notifySuccess } from "@/utils/notify";

type Target = "VERIFIED" | "REJECTED" | "SUSPENDED";

const NOTE_TEXT: Record<
  "REJECTED" | "SUSPENDED",
  { title: string; help: string; confirm: string; success: string }
> = {
  REJECTED: {
    title: "Refuser ce profil",
    help: "Le motif est montré à l’intercesseur, qui pourra corriger son profil et le soumettre de nouveau.",
    confirm: "Refuser",
    success: "Profil refusé.",
  },
  SUSPENDED: {
    title: "Suspendre cet intercesseur",
    help: "Il ne pourra plus s’engager sur de nouveaux sujets. Le motif lui est montré.",
    confirm: "Suspendre",
    success: "Intercesseur suspendu.",
  },
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text size="sm" component="div">
        {children}
      </Text>
    </div>
  );
}

/** Détail d'un profil d'intercesseur et décisions du Super Admin (chacune confirmée). */
export function IntercessorDrawer({
  id,
  onClose,
}: {
  id: string | null;
  onClose: () => void;
}) {
  const detail = useAdminIntercessor(id);
  const d = detail.data;
  const queryClient = useQueryClient();
  const [noteFor, setNoteFor] = useState<"REJECTED" | "SUSPENDED" | null>(null);
  const [note, setNote] = useState("");

  const run = useMutation({
    mutationFn: (v: { status: Target; note?: string }) =>
      updateIntercessorStatus(id as string, v),
    onSuccess: async (_d, v) => {
      notifySuccess(
        v.status === "VERIFIED"
          ? "Intercesseur validé."
          : NOTE_TEXT[v.status].success,
      );
      setNoteFor(null);
      setNote("");
      await queryClient.invalidateQueries({ queryKey: adminIntercessorsKey });
      await queryClient.invalidateQueries({ queryKey: ["prayer"] });
    },
    onError: notifyError,
  });

  const validate = (reactivate: boolean) =>
    modals.openConfirmModal({
      title: reactivate ? "Réactiver cet intercesseur ?" : "Valider cet intercesseur ?",
      children: (
        <Text size="sm">
          {reactivate
            ? "Il pourra de nouveau s’engager sur des sujets de prière."
            : "Il pourra recevoir des sujets de prière et s’y engager. Les fidèles verront son nom et sa photo."}
        </Text>
      ),
      centered: true,
      labels: { confirm: reactivate ? "Réactiver" : "Valider", cancel: "Retour" },
      onConfirm: () => run.mutate({ status: "VERIFIED" }),
    });

  const text = noteFor ? NOTE_TEXT[noteFor] : null;
  const valid = note.trim().length >= 3;
  const close = () => {
    setNoteFor(null);
    setNote("");
  };

  return (
    <>
      <Drawer
        opened={Boolean(id)}
        onClose={onClose}
        position="right"
        size="lg"
        title={
          <Text fw={600} fz="lg">
            Profil d’intercesseur
          </Text>
        }
      >
        {detail.isError && !d ? (
          <Alert color="orange" variant="light" icon={<IconAlertCircle size={18} />}>
            Le détail n’a pas pu être chargé. Fermez ce panneau et réessayez.
          </Alert>
        ) : !d ? (
          <Stack aria-busy="true">
            <Skeleton h={24} w="60%" />
            <Skeleton h={140} />
          </Stack>
        ) : (
          <Stack gap="md">
            <Group justify="space-between" align="flex-start" wrap="nowrap">
              <Group wrap="nowrap">
                <Avatar src={d.photoUrl} size={64} radius="xl" alt={d.displayName}>
                  {d.displayName.slice(0, 1).toUpperCase()}
                </Avatar>
                <Stack gap={2}>
                  <Text fz={22} fw={700} lh={1.2}>
                    {d.displayName}
                  </Text>
                  <Text size="sm" c="dimmed">
                    Inscrit le {formatDateTime(d.createdAt)}
                  </Text>
                </Stack>
              </Group>
              <StatusBadge value={intercessorStatus[d.status]} dot />
            </Group>

            {d.verificationNote && (d.status === "REJECTED" || d.status === "SUSPENDED") && (
              <Alert
                color="red"
                variant="light"
                title={d.status === "REJECTED" ? "Motif du refus" : "Motif de la suspension"}
              >
                {d.verificationNote}
              </Alert>
            )}

            <div>
              <Text size="xs" c="dimmed">
                Présentation
              </Text>
              <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
                {d.bio || "—"}
              </Text>
            </div>

            <SimpleGrid cols={2}>
              <Field label="Utilisateur">{fullName(d.user) || "—"}</Field>
              <Field label="Téléphone">{d.user.phone ?? "—"}</Field>
              <Field label="E-mail">{d.user.email ?? "—"}</Field>
              <Field label="Pays">{d.country.name}</Field>
              <Field label="Fuseau horaire">{d.country.timezone}</Field>
              <Field label="Église déclarée">{d.organization?.name ?? "—"}</Field>
              {d.verifiedAt && <Field label="Validé le">{formatDateTime(d.verifiedAt)}</Field>}
              {d.suspendedAt && <Field label="Suspendu le">{formatDateTime(d.suspendedAt)}</Field>}
              {d.profileUpdatedAt && (
                <Field label="Profil modifié le">{formatDateTime(d.profileUpdatedAt)}</Field>
              )}
            </SimpleGrid>

            <Card withBorder>
              <Text size="sm" fw={600} mb={6}>
                Activité
              </Text>
              <SimpleGrid cols={{ base: 2, sm: 4 }}>
                <Field label="Engagements en cours">{d.stats.commitments.ACTIVE}</Field>
                <Field label="Terminés">{d.stats.commitments.COMPLETED}</Field>
                <Field label="Retirés">{d.stats.commitments.WITHDRAWN}</Field>
                <Field label="Pointages">{d.stats.checkIns}</Field>
              </SimpleGrid>
            </Card>

            <Card withBorder>
              <Text size="sm" fw={600} mb={6}>
                Assiduité
              </Text>
              <SimpleGrid cols={{ base: 2, sm: 4 }}>
                <Field label="Taux d’assiduité">
                  {d.stats.attendanceRate === null ? "—" : `${d.stats.attendanceRate} %`}
                </Field>
                <Field label="Créneaux dus">{d.stats.attendance.dueSlots}</Field>
                <Field label="Pointés">{d.stats.attendance.prayedSlots}</Field>
                <Field label="Manqués">{d.stats.attendance.missedSlots}</Field>
              </SimpleGrid>
              <Text size="xs" c="dimmed" mt={6}>
                {d.stats.attendance.plannedSlots} créneau(x) prévu(s) au total. Un créneau est manqué s’il n’est pas pointé 3 h après son heure.
              </Text>
            </Card>

            <Card withBorder>
              <Text size="sm" fw={600} mb={6}>
                Identité et portefeuille
              </Text>
              <Group mb="xs" gap="xs">
                <Text size="sm">Vérification d’identité :</Text>
                {d.kycStatus ? <StatusBadge value={kycStatusLabel[d.kycStatus]} dot /> : <Text size="sm" c="dimmed">non soumise</Text>}
                {d.kycId && (
                  <Anchor component={Link} to={`/admin/intercessors?tab=kyc&kyc=${d.kycId}`} size="sm">
                    Ouvrir la fiche
                  </Anchor>
                )}
              </Group>
              {d.wallet ? (
                <SimpleGrid cols={{ base: 2, sm: 4 }}>
                  <Field label="Solde">{formatMoney(d.wallet.balance, d.wallet.currencySymbol ?? d.wallet.currency ?? "")}</Field>
                  <Field label="Disponible">{formatMoney(d.wallet.available, d.wallet.currencySymbol ?? d.wallet.currency ?? "")}</Field>
                  <Field label="Réservé">{formatMoney(d.wallet.reserved ?? d.wallet.pending ?? 0, d.wallet.currencySymbol ?? d.wallet.currency ?? "")}</Field>
                  <Field label="Total reçu">{formatMoney(d.wallet.totalReceived, d.wallet.currencySymbol ?? d.wallet.currency ?? "")}</Field>
                </SimpleGrid>
              ) : (
                <Text size="sm" c="dimmed">Aucune offrande reçue pour le moment.</Text>
              )}
            </Card>

            <Group>
              {d.status === "PENDING" && (
                <>
                  <Button loading={run.isPending} onClick={() => validate(false)}>
                    Valider
                  </Button>
                  <Button variant="light" color="red" onClick={() => setNoteFor("REJECTED")}>
                    Refuser
                  </Button>
                </>
              )}
              {d.status === "VERIFIED" && (
                <Button variant="light" color="red" onClick={() => setNoteFor("SUSPENDED")}>
                  Suspendre
                </Button>
              )}
              {(d.status === "SUSPENDED" || d.status === "REJECTED") && (
                <Button loading={run.isPending} onClick={() => validate(true)}>
                  {d.status === "SUSPENDED" ? "Réactiver" : "Valider quand même"}
                </Button>
              )}
            </Group>

            <Divider label={`Signalements (${d.reports.length})`} labelPosition="left" />
            {d.reports.length === 0 ? (
              <Text size="sm" c="dimmed">
                Aucun signalement.
              </Text>
            ) : (
              <Stack gap="xs">
                {d.reports.map((r) => (
                  <Card key={r.id} withBorder p="sm">
                    <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
                      {r.reason}
                    </Text>
                    <Text size="xs" c="dimmed" mt={4}>
                      {fullName(r.reporter) || "Un fidèle"} · {formatDateTime(r.createdAt)}
                    </Text>
                  </Card>
                ))}
              </Stack>
            )}
            <Text size="xs" c="dimmed">
              Par respect de la confidentialité, le contenu des demandes de prière n’est jamais affiché ici.
            </Text>
          </Stack>
        )}
      </Drawer>

      <Modal opened={Boolean(noteFor)} onClose={close} title={text?.title} centered>
        {text && noteFor && (
          <Stack>
            <Text size="sm" c="dimmed">
              {text.help}
            </Text>
            <Textarea
              label="Motif"
              required
              autosize
              minRows={3}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.currentTarget.value)}
              error={note.length > 0 && !valid ? "3 caractères au moins." : undefined}
            />
            <Group justify="flex-end">
              <Button variant="default" onClick={close}>
                Retour
              </Button>
              <Button
                color="red"
                disabled={!valid}
                loading={run.isPending}
                onClick={() => run.mutate({ status: noteFor, note: note.trim() })}
              >
                {text.confirm}
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </>
  );
}
