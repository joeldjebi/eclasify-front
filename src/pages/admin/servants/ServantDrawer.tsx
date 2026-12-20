import {
  Alert,
  Anchor,
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  Drawer,
  Group,
  Image,
  Modal,
  Select,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  Textarea,
} from "@mantine/core";
import { IconAlertCircle, IconAlertTriangle, IconRefresh, IconShieldCheck } from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { ApiError } from "@/api/client";
import {
  adminServantsKey,
  adminServantTypesKey,
  rejectServantKyc,
  servantKycStatus,
  servantStatus,
  updateServantStatus,
  useAdminServant,
  useAdminServantTypes,
} from "@/api/servants";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTime, fullName } from "@/utils/format";
import { notifyError, notifySuccess } from "@/utils/notify";

type NoteTarget = "REJECTED" | "SUSPENDED" | "KYC";

const NOTE_TEXT: Record<NoteTarget, { title: string; help: string; confirm: string; success: string }> = {
  REJECTED: {
    title: "Refuser cette demande",
    help: "Le motif est montré au serviteur, qui pourra corriger son profil et le soumettre de nouveau.",
    confirm: "Refuser",
    success: "Demande refusée.",
  },
  SUSPENDED: {
    title: "Suspendre ce serviteur",
    help: "Sa page n’est plus visible et il ne peut plus la modifier. Le motif lui est montré.",
    confirm: "Suspendre",
    success: "Serviteur suspendu.",
  },
  KYC: {
    title: "Refuser seulement l’identité",
    help: "Le profil reste en attente. Le motif est montré au serviteur, qui renverra sa pièce et son selfie.",
    confirm: "Refuser l’identité",
    success: "Identité refusée : le serviteur doit la renvoyer.",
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

const LINK_LABELS: Record<string, string> = {
  facebook: "Facebook",
  youtube: "YouTube",
  instagram: "Instagram",
  tiktok: "TikTok",
  website: "Site web",
};

/** Fiche d'un serviteur de Dieu : identité en clair, alertes, signalements et décisions du Super Admin. */
export function ServantDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const detail = useAdminServant(id);
  const d = detail.data;
  const types = useAdminServantTypes();
  const queryClient = useQueryClient();
  const [noteFor, setNoteFor] = useState<NoteTarget | null>(null);
  const [note, setNote] = useState("");
  const [validating, setValidating] = useState(false);
  const [typeId, setTypeId] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: adminServantsKey });
    await queryClient.invalidateQueries({ queryKey: adminServantTypesKey });
  };

  const run = useMutation({
    mutationFn: (v: { status: "VERIFIED" | "REJECTED" | "SUSPENDED"; note?: string; typeId?: string }) =>
      updateServantStatus(id as string, v),
    onSuccess: async (_r, v) => {
      notifySuccess(
        v.status === "VERIFIED"
          ? d?.status === "SUSPENDED"
            ? "Serviteur réactivé."
            : "Serviteur validé."
          : NOTE_TEXT[v.status].success,
      );
      setApiError(null);
      setNoteFor(null);
      setValidating(false);
      setNote("");
      await refresh();
    },
    onError: (e) => {
      setNoteFor(null);
      setValidating(false);
      if (e instanceof ApiError && e.status === 409) setApiError(e.message);
      else notifyError(e);
    },
  });

  const rejectKyc = useMutation({
    mutationFn: (n: string) => rejectServantKyc(id as string, n),
    onSuccess: async () => {
      notifySuccess(NOTE_TEXT.KYC.success);
      setApiError(null);
      setNoteFor(null);
      setNote("");
      await refresh();
    },
    onError: (e) => {
      setNoteFor(null);
      if (e instanceof ApiError && e.status === 409) setApiError(e.message);
      else notifyError(e);
    },
  });

  const valid = note.trim().length >= 3;
  const closeNote = () => {
    setNoteFor(null);
    setNote("");
  };
  const openValidate = () => {
    setApiError(null);
    setTypeId(d?.type.id ?? null);
    setValidating(true);
  };
  const reactivation = d?.status === "SUSPENDED";
  const typeOptions = (types.data ?? [])
    .filter((t) => t.isActive || t.id === d?.type.id)
    .map((t) => ({ value: t.id, label: t.isActive ? t.name : `${t.name} (désactivé)` }));

  return (
    <>
      <Drawer
        opened={Boolean(id)}
        onClose={() => {
          setApiError(null);
          onClose();
        }}
        position="right"
        size="lg"
        title={
          <Text fw={600} fz="lg">
            Serviteur de Dieu
          </Text>
        }
      >
        {detail.isError && !d ? (
          <Alert color="orange" variant="light" icon={<IconAlertCircle size={18} />}>
            La fiche n’a pas pu être chargée. Fermez ce panneau et réessayez.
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
                    {d.type.name} · demande du {formatDateTime(d.createdAt)}
                  </Text>
                </Stack>
              </Group>
              <StatusBadge value={servantStatus[d.status]} dot />
            </Group>

            {/* Alertes : ce que le Super Admin doit voir avant de décider */}
            {d.currentChurch && (
              <Alert color="red" variant="light" icon={<IconAlertTriangle size={18} />} title="Cette personne a une église">
                Cette personne dirige ou prêche dans l’église {d.currentChurch.name} : elle ne peut pas être serviteur solo.
              </Alert>
            )}
            {d.status === "SUSPENDED" && d.suspensionReason === "CHURCH_ROLE" && d.suspendedForChurch && (
              <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} />} title="Suspension automatique">
                Suspendu automatiquement : prédicateur de l’église {d.suspendedForChurch.name}.
              </Alert>
            )}
            {d.reactivationRequestedAt && (
              <Alert color="blue" variant="light" icon={<IconShieldCheck size={18} />} title="Demande de réactivation">
                Le serviteur demande à être réactivé depuis le {formatDateTime(d.reactivationRequestedAt)}.
                {d.currentChurch ? "" : " Il n’a plus d’église aujourd’hui."}
              </Alert>
            )}
            {d.similarPreachers.length > 0 && (
              <Alert color="yellow" variant="light" icon={<IconAlertTriangle size={18} />} title="Noms proches parmi les prédicateurs d’église">
                <Stack gap={4}>
                  <Text size="sm">Vérifiez qu’il ne s’agit pas de la même personne avec un second compte.</Text>
                  {d.similarPreachers.map((p) => (
                    <Text key={p.id} size="sm">
                      <Text span fw={600}>
                        {p.name || "Sans nom"}
                      </Text>
                      {p.phone ? ` · ${p.phone}` : ""}
                      {p.churches.length > 0 ? ` · ${p.churches.map((c) => c.name).join(", ")}` : ""}
                    </Text>
                  ))}
                </Stack>
              </Alert>
            )}
            {apiError && (
              <Alert color="orange" variant="light" icon={<IconAlertCircle size={18} />} title="Action impossible" withCloseButton onClose={() => setApiError(null)}>
                {apiError}
              </Alert>
            )}

            {d.verificationNote && (d.status === "REJECTED" || d.status === "SUSPENDED") && (
              <Alert color="red" variant="light" title={d.status === "REJECTED" ? "Motif du refus" : "Motif de la suspension"}>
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

            {(d.status === "VERIFIED" || d.status === "SUSPENDED") && (
              <Anchor component={Link} to={`/admin/teachings?servantId=${d.id}`} size="sm">
                Voir ses messages
              </Anchor>
            )}

            <SimpleGrid cols={2}>
              <Field label="Type">{d.type.name}</Field>
              <Field label="Abonnés">{d.followers}</Field>
              <Field label="Ville">{d.city ?? "—"}</Field>
              <Field label="Pays">{d.country.name}</Field>
              <Field label="Compte">{fullName(d.user) || "—"}</Field>
              <Field label="Téléphone">{d.user.phone ?? "—"}</Field>
              <Field label="E-mail">{d.user.email ?? "—"}</Field>
              <Field label="Déclaré « sans église » le">{d.noChurchDeclaredAt ? formatDateTime(d.noChurchDeclaredAt) : "—"}</Field>
              {d.verifiedAt && <Field label="Validé le">{formatDateTime(d.verifiedAt)}</Field>}
              {d.suspendedAt && <Field label="Suspendu le">{formatDateTime(d.suspendedAt)}</Field>}
              {d.profileUpdatedAt && <Field label="Profil modifié le">{formatDateTime(d.profileUpdatedAt)}</Field>}
            </SimpleGrid>

            {Object.keys(d.links).length > 0 && (
              <div>
                <Text size="xs" c="dimmed">
                  Liens
                </Text>
                <Stack gap={2}>
                  {Object.entries(d.links).map(([k, url]) => (
                    <Text key={k} size="sm">
                      {LINK_LABELS[k] ?? k} :{" "}
                      <Anchor href={url} target="_blank" rel="noopener noreferrer" size="sm">
                        {url}
                      </Anchor>
                    </Text>
                  ))}
                </Stack>
              </div>
            )}

            <Card withBorder>
              <Group justify="space-between" mb={6}>
                <Text size="sm" fw={600}>
                  Identité
                </Text>
                {d.identity.status ? (
                  <StatusBadge value={servantKycStatus[d.identity.status]} dot />
                ) : (
                  <Badge color="gray" variant="light">
                    Non envoyée
                  </Badge>
                )}
              </Group>
              {d.identity.source === "INTERCESSOR" && (
                <Alert color="green" variant="light" mb="sm" icon={<IconShieldCheck size={18} />}>
                  Identité déjà vérifiée en tant qu’intercesseur.
                </Alert>
              )}
              {d.identity.status === null && (
                <Text size="sm" c="dimmed">
                  Le serviteur n’a pas encore envoyé sa pièce d’identité : le profil ne peut pas être validé.
                </Text>
              )}
              {d.identity.status === "REJECTED" && (d.kyc?.note ?? d.identity.note) && (
                <Alert color="red" variant="light" mb="sm" title="Motif du refus de l’identité">
                  {d.kyc?.note ?? d.identity.note}
                </Alert>
              )}
              {d.kyc && (
                <Stack gap="sm">
                  <Alert color="blue" variant="light">
                    Données sensibles : chaque consultation de cette fiche est enregistrée dans le journal d’activité.
                  </Alert>
                  <SimpleGrid cols={2}>
                    <Field label="Nom et prénoms">{d.kyc.fullName}</Field>
                    <Field label="Type de pièce">{d.kyc.idTypeLabel ?? d.kyc.idType ?? "—"}</Field>
                    <Field label="Numéro de pièce">
                      <Text span ff="monospace" size="sm">
                        {d.kyc.idNumber}
                      </Text>
                    </Field>
                    {d.kyc.submittedAt && <Field label="Envoyée le">{formatDateTime(d.kyc.submittedAt)}</Field>}
                    {d.kyc.reviewedAt && (
                      <Field label="Examinée le">
                        {formatDateTime(d.kyc.reviewedAt)}
                        {d.kyc.reviewedBy ? ` · ${fullName(d.kyc.reviewedBy)}` : ""}
                      </Field>
                    )}
                  </SimpleGrid>
                  <div>
                    <Group justify="space-between" mb={4}>
                      <Text size="sm" fw={600}>
                        Selfie
                      </Text>
                      <Button
                        size="xs"
                        variant="subtle"
                        leftSection={<IconRefresh size={14} />}
                        loading={detail.isFetching}
                        onClick={() => void detail.refetch()}
                      >
                        Recharger
                      </Button>
                    </Group>
                    {d.kyc.selfieUrl ? (
                      <Image
                        src={d.kyc.selfieUrl}
                        alt="Selfie du serviteur"
                        radius="md"
                        maw={360}
                        fit="contain"
                        referrerPolicy="no-referrer"
                        fallbackSrc="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="
                      />
                    ) : (
                      <Text size="sm" c="dimmed">
                        Aucun selfie.
                      </Text>
                    )}
                    <Text size="xs" c="dimmed" mt={4}>
                      Le lien de l’image expire au bout de 2 minutes : si elle ne s’affiche plus, cliquez sur « Recharger ».
                    </Text>
                  </div>
                </Stack>
              )}
            </Card>

            <Group>
              {d.status === "PENDING" && (
                <>
                  <Button loading={run.isPending} onClick={openValidate}>
                    Valider
                  </Button>
                  <Button variant="light" color="red" onClick={() => setNoteFor("REJECTED")}>
                    Refuser
                  </Button>
                  {d.identity.status === "PENDING" && d.identity.source === "SERVANT" && (
                    <Button variant="subtle" color="red" onClick={() => setNoteFor("KYC")}>
                      Refuser seulement l’identité
                    </Button>
                  )}
                </>
              )}
              {d.status === "VERIFIED" && (
                <Button variant="light" color="red" onClick={() => setNoteFor("SUSPENDED")}>
                  Suspendre
                </Button>
              )}
              {(d.status === "SUSPENDED" || d.status === "REJECTED") && (
                <Button loading={run.isPending} onClick={openValidate}>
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
          </Stack>
        )}
      </Drawer>

      <Modal opened={validating} onClose={() => setValidating(false)} title={reactivation ? "Réactiver ce serviteur" : "Valider ce serviteur"} centered>
        <Stack>
          <Text size="sm" c="dimmed">
            {reactivation
              ? "Sa page redevient visible par les fidèles."
              : "Sa page devient visible par les fidèles et son identité en attente est validée. Vous pouvez corriger son type si besoin."}
          </Text>
          <Select
            label="Type"
            data={typeOptions}
            value={typeId}
            onChange={setTypeId}
            allowDeselect={false}
            checkIconPosition="right"
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setValidating(false)}>
              Retour
            </Button>
            <Button
              loading={run.isPending}
              onClick={() => run.mutate({ status: "VERIFIED", ...(typeId && typeId !== d?.type.id ? { typeId } : {}) })}
            >
              {reactivation ? "Réactiver" : "Valider"}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal opened={Boolean(noteFor)} onClose={closeNote} title={noteFor ? NOTE_TEXT[noteFor].title : undefined} centered>
        {noteFor && (
          <Stack>
            <Text size="sm" c="dimmed">
              {NOTE_TEXT[noteFor].help}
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
              <Button variant="default" onClick={closeNote}>
                Retour
              </Button>
              <Button
                color="red"
                disabled={!valid}
                loading={run.isPending || rejectKyc.isPending}
                onClick={() =>
                  noteFor === "KYC" ? rejectKyc.mutate(note.trim()) : run.mutate({ status: noteFor, note: note.trim() })
                }
              >
                {NOTE_TEXT[noteFor].confirm}
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </>
  );
}
