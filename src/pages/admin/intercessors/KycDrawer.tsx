import { Alert, Button, Drawer, Group, Image, Modal, SimpleGrid, Skeleton, Stack, Text, Textarea } from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconAlertCircle, IconRefresh } from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  adminIntercessorsKey,
  adminKycKey,
  kycStatusLabel,
  reviewKyc,
  useAdminKyc,
} from "@/api/intercessors";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTime, fullName } from "@/utils/format";
import { notifyError, notifySuccess } from "@/utils/notify";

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

/** Fiche d'identité d'un intercesseur : pièce, selfie (lien signé 2 min) et décision du Super Admin. */
export function KycDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const detail = useAdminKyc(id);
  const k = detail.data;
  const queryClient = useQueryClient();
  const [refuse, setRefuse] = useState(false);
  const [note, setNote] = useState("");

  const run = useMutation({
    mutationFn: (v: { status: "VERIFIED" | "REJECTED"; note?: string }) => reviewKyc(id as string, v),
    onSuccess: async (_r, v) => {
      notifySuccess(v.status === "VERIFIED" ? "Identité vérifiée." : "Identité refusée.");
      setRefuse(false);
      setNote("");
      await queryClient.invalidateQueries({ queryKey: adminKycKey });
      await queryClient.invalidateQueries({ queryKey: adminIntercessorsKey });
    },
    onError: notifyError,
  });

  const valid = note.trim().length >= 3;
  const close = () => {
    setRefuse(false);
    setNote("");
  };

  return (
    <>
      <Drawer
        opened={Boolean(id)}
        onClose={onClose}
        position="right"
        size="lg"
        title={<Text fw={600} fz="lg">Vérification d’identité</Text>}
      >
        {detail.isError && !k ? (
          <Alert color="orange" variant="light" icon={<IconAlertCircle size={18} />}>
            La fiche n’a pas pu être chargée. Fermez ce panneau et réessayez.
          </Alert>
        ) : !k ? (
          <Stack aria-busy="true">
            <Skeleton h={24} w="60%" />
            <Skeleton h={240} />
          </Stack>
        ) : (
          <Stack gap="md">
            <Group justify="space-between">
              <Text size="sm" c="dimmed">
                Intercesseur : {k.intercessor.displayName}
              </Text>
              <StatusBadge value={kycStatusLabel[k.status]} dot />
            </Group>

            <Alert color="blue" variant="light">
              Données sensibles : chaque consultation de cette fiche est enregistrée dans le journal d’activité.
            </Alert>

            {k.status === "REJECTED" && k.note && (
              <Alert color="red" variant="light" title="Motif du refus">
                {k.note}
              </Alert>
            )}

            <SimpleGrid cols={2}>
              <Field label="Nom et prénoms">{k.fullName}</Field>
              <Field label="Type de pièce">{k.idTypeLabel ?? k.idType ?? "—"}</Field>
              <Field label="Numéro de pièce">
                <Text span ff="monospace" size="sm">
                  {k.idNumber}
                </Text>
              </Field>
              <Field label="Compte utilisateur">{fullName(k.user)}</Field>
              <Field label="Téléphone">{k.user.phone ?? "—"}</Field>
              {k.submittedAt && <Field label="Soumise le">{formatDateTime(k.submittedAt)}</Field>}
              {k.reviewedAt && (
                <Field label="Examinée le">
                  {formatDateTime(k.reviewedAt)}
                  {k.reviewedBy ? ` · ${fullName(k.reviewedBy)}` : ""}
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
              {k.selfieUrl ? (
                <Image
                  src={k.selfieUrl}
                  alt="Selfie de l’intercesseur"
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

            <Group>
              {k.status === "PENDING" && (
                <>
                  <Button
                    loading={run.isPending}
                    onClick={() =>
                      modals.openConfirmModal({
                        title: "Valider cette identité ?",
                        children: (
                          <Text size="sm">
                            Vous confirmez que le nom, la pièce et le selfie correspondent. L’intercesseur pourra demander un retrait.
                          </Text>
                        ),
                        centered: true,
                        labels: { confirm: "Valider", cancel: "Retour" },
                        onConfirm: () => run.mutate({ status: "VERIFIED" }),
                      })
                    }
                  >
                    Valider
                  </Button>
                  <Button variant="light" color="red" onClick={() => setRefuse(true)}>
                    Refuser
                  </Button>
                </>
              )}
              {k.status === "VERIFIED" && (
                <Button variant="light" color="red" onClick={() => setRefuse(true)}>
                  Révoquer
                </Button>
              )}
            </Group>
          </Stack>
        )}
      </Drawer>

      <Modal
        opened={refuse}
        onClose={close}
        title={k?.status === "VERIFIED" ? "Révoquer cette identité" : "Refuser cette identité"}
        centered
      >
        <Stack>
          <Text size="sm" c="dimmed">
            Le motif est montré à l’intercesseur. {k?.status === "VERIFIED" ? "Il ne pourra plus retirer d’argent tant qu’il n’aura pas fourni une nouvelle vérification." : "Il pourra soumettre de nouveau ses informations."}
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
              onClick={() => run.mutate({ status: "REJECTED", note: note.trim() })}
            >
              {k?.status === "VERIFIED" ? "Révoquer" : "Refuser"}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
