import {
  Alert,
  Anchor,
  Button,
  Card,
  Divider,
  Drawer,
  Group,
  Modal,
  SimpleGrid,
  Skeleton,
  Stack,
  Table,
  Text,
  TextInput,
  Textarea,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconAlertCircle } from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { api } from "@/api/client";
import {
  type AdminWithdrawalDetail,
  adminWithdrawalsKey,
  useAdminWithdrawal,
} from "@/api/withdrawals";
import { kycStatusLabel } from "@/api/intercessors";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTime, formatMoney, fullName } from "@/utils/format";
import { notifyError, notifySuccess } from "@/utils/notify";
import {
  ledgerTypeLabels,
  payoutMethodLabels,
  withdrawalStatus,
} from "./constants";

type Action = "reject" | "pay" | "fail";

const ACTION_TEXT: Record<
  Action,
  {
    title: string;
    label: string;
    field: string;
    help: string;
    confirm: string;
    color: string;
    multiline: boolean;
  }
> = {
  reject: {
    title: "Refuser cette demande",
    label: "Refuser la demande",
    field: "Motif du refus",
    help: "Le motif est montré au ministère. Le montant réservé retourne dans son solde disponible.",
    confirm: "Refuser",
    color: "red",
    multiline: true,
  },
  pay: {
    title: "Marquer cette demande comme payée",
    label: "Marquer payé",
    field: "Référence du transfert",
    help: "À saisir après avoir versé le montant net (Mobile Money ou virement) : identifiant de la transaction ou du virement.",
    confirm: "Confirmer le paiement",
    color: "green",
    multiline: false,
  },
  fail: {
    title: "Marquer le versement en échec",
    label: "Échec du versement",
    field: "Motif de l’échec",
    help: "Le montant réservé retourne dans le solde disponible du ministère.",
    confirm: "Marquer en échec",
    color: "red",
    multiline: true,
  },
};

const person = (p: AdminWithdrawalDetail["requestedBy"] | null) =>
  p ? fullName(p) || p.email || p.phone || "—" : "—";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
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

/** Détail d'une demande de retrait et décisions du Super Admin (chacune confirmée). */
export function WithdrawalDrawer({
  id,
  onClose,
  onOpen,
}: {
  id: string | null;
  onClose: () => void;
  onOpen: (id: string) => void;
}) {
  const detail = useAdminWithdrawal(id);
  const w = detail.data;
  const queryClient = useQueryClient();
  const [action, setAction] = useState<Action | null>(null);
  const [value, setValue] = useState("");

  const run = useMutation({
    mutationFn: (v: { path: string; body?: Record<string, string> }) =>
      api.post<AdminWithdrawalDetail>(
        `/admin/withdrawals/${id}/${v.path}`,
        v.body ?? {},
      ),
    onSuccess: async (_d, v) => {
      notifySuccess(
        {
          approve: "Demande approuvée.",
          reject: "Demande refusée.",
          pay: "Retrait marqué comme payé.",
          fail: "Retrait marqué en échec.",
        }[v.path] ?? "Enregistré.",
      );
      setAction(null);
      setValue("");
      await queryClient.invalidateQueries({ queryKey: adminWithdrawalsKey });
    },
    onError: notifyError,
  });

  const approve = () =>
    modals.openConfirmModal({
      title: "Approuver cette demande ?",
      children: (
        <Text size="sm">
          Vous confirmez que la demande est recevable. Vous pourrez ensuite
          verser {w ? formatMoney(w.netAmount, w.currencyCode) : "la somme"}{" "}
          (montant net, frais de retrait déduits) puis la marquer comme payée.
        </Text>
      ),
      centered: true,
      labels: { confirm: "Approuver", cancel: "Retour" },
      onConfirm: () => run.mutate({ path: "approve" }),
    });

  const text = action ? ACTION_TEXT[action] : null;
  const trimmed = value.trim();
  const valid = trimmed.length >= 3;

  return (
    <>
      <Drawer
        opened={Boolean(id)}
        onClose={onClose}
        position="right"
        size="lg"
        title={
          <Text fw={600} fz="lg">
            Demande de retrait
          </Text>
        }
      >
        {detail.isError && !w ? (
          <Alert
            color="orange"
            variant="light"
            icon={<IconAlertCircle size={18} />}
          >
            Le détail n’a pas pu être chargé. Fermez ce panneau et réessayez.
          </Alert>
        ) : !w ? (
          <Stack aria-busy="true">
            <Skeleton h={24} w="60%" />
            <Skeleton h={140} />
          </Stack>
        ) : (
          <Stack gap="md">
            <Group justify="space-between" align="flex-start">
              <Stack gap={2}>
                <Text fz={28} fw={700} lh={1.1}>
                  À verser : {formatMoney(w.netAmount, w.currencyCode)}
                </Text>
                <Text size="sm">
                  Montant demandé {formatMoney(w.amount, w.currencyCode)}
                  {w.feeAmount > 0
                    ? ` · frais de retrait (${w.feeRate} %) ${formatMoney(w.feeAmount, w.currencyCode)}`
                    : " · sans frais de retrait"}
                </Text>
                <Text size="sm" c="dimmed">
                  Demandé le {formatDateTime(w.createdAt)} par{" "}
                  {person(w.requestedBy)}
                </Text>
              </Stack>
              <StatusBadge value={withdrawalStatus[w.status]} dot />
            </Group>

            {w.reason && (
              <Alert
                color="red"
                variant="light"
                title={w.status === "FAILED" ? "Motif de l’échec" : "Motif"}
              >
                {w.reason}
              </Alert>
            )}

            {w.intercessor && (
              <Alert color="blue" variant="light">
                Vérifiez que le titulaire du compte Mobile Money correspond au nom vérifié (
                {w.intercessor.kyc?.fullName ?? w.holderName}) avant de verser.
              </Alert>
            )}

            <SimpleGrid cols={2}>
              {w.intercessor && (
                <>
                  <Field label="Intercesseur">{w.intercessor.displayName}</Field>
                  <Field label="Nom vérifié (KYC)">{w.intercessor.kyc?.fullName ?? "—"}</Field>
                  <Field label="Statut de l’identité">
                    {w.intercessor.kyc ? (
                      <Group gap="xs">
                        <StatusBadge value={kycStatusLabel[w.intercessor.kyc.status]} />
                        <Anchor
                          component={Link}
                          to={`/admin/intercessors?tab=kyc&kyc=${w.intercessor.kyc.id}`}
                          size="sm"
                        >
                          Voir la fiche
                        </Anchor>
                      </Group>
                    ) : (
                      "Non soumise"
                    )}
                  </Field>
                </>
              )}
              {!w.intercessor && (
              <Field label="Ministère">
                {w.organization ? (
                  <Anchor
                    component={Link}
                    to={`/admin/organizations/${w.organization.id}`}
                  >
                    {w.organization.name}
                  </Anchor>
                ) : (
                  "—"
                )}
              </Field>
              )}
              {!w.intercessor && <Field label="Branche">{w.branch?.name ?? "—"}</Field>}
              <Field label="Mode de versement">
                {payoutMethodLabels[w.method]}
              </Field>
              <Field
                label={w.method === "MOBILE_MONEY" ? "Opérateur" : "Banque"}
              >
                {w.provider ?? "—"}
              </Field>
              <Field
                label={w.method === "MOBILE_MONEY" ? "Numéro" : "RIB / IBAN"}
              >
                <Text span ff="monospace" size="sm">
                  {w.destination}
                </Text>
              </Field>
              <Field label="Titulaire">{w.holderName}</Field>
              {w.note && <Field label="Note du demandeur">{w.note}</Field>}
              {w.providerReference && (
                <Field label="Référence du transfert">
                  <Text span ff="monospace" size="sm">
                    {w.providerReference}
                  </Text>
                </Field>
              )}
              {w.approvedAt && (
                <Field label="Approuvé">
                  {formatDateTime(w.approvedAt)} · {person(w.approvedBy)}
                </Field>
              )}
              {w.paidAt && (
                <Field label="Payé">
                  {formatDateTime(w.paidAt)} · {person(w.paidBy)}
                </Field>
              )}
              {w.closedAt && (
                <Field label="Clôturé">
                  {formatDateTime(w.closedAt)} · {person(w.closedBy)}
                </Field>
              )}
            </SimpleGrid>

            <Card withBorder>
              <Text size="sm" fw={600} mb={6}>
                {w.intercessor ? "Portefeuille de l’intercesseur" : "Portefeuille de la branche"}
              </Text>
              <SimpleGrid cols={3}>
                <Field label="Fonds détenus">
                  {formatMoney(w.wallet.balance, w.currencyCode)}
                </Field>
                <Field label="Disponible">
                  {formatMoney(w.wallet.available, w.currencyCode)}
                </Field>
                <Field label="Réservé">
                  {formatMoney(w.wallet.reserved, w.currencyCode)}
                </Field>
              </SimpleGrid>
            </Card>

            <Group>
              {w.status === "REQUESTED" && (
                <Button loading={run.isPending} onClick={approve}>
                  Approuver
                </Button>
              )}
              {w.status === "APPROVED" && (
                <Button color="green" onClick={() => setAction("pay")}>
                  Marquer payé
                </Button>
              )}
              {(w.status === "REQUESTED" || w.status === "APPROVED") && (
                <Button
                  variant="light"
                  color="red"
                  onClick={() => setAction("reject")}
                >
                  Refuser
                </Button>
              )}
              {(w.status === "APPROVED" || w.status === "PROCESSING") && (
                <Button
                  variant="light"
                  color="orange"
                  onClick={() => setAction("fail")}
                >
                  Échec du versement
                </Button>
              )}
            </Group>

            <Divider label="10 dernières écritures" labelPosition="left" />
            <Table.ScrollContainer minWidth={380}>
              <Table verticalSpacing={4}>
                <Table.Tbody>
                  {w.ledger.map((e) => (
                    <Table.Tr key={e.id}>
                      <Table.Td>
                        <Text size="sm">
                          {ledgerTypeLabels[e.type] ?? e.type}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {formatDateTime(e.createdAt)}
                        </Text>
                      </Table.Td>
                      <Table.Td ta="right">
                        <Text size="sm" c={e.amount < 0 ? "red" : undefined}>
                          {e.amount > 0 ? "+" : ""}
                          {formatMoney(e.amount, w.currencyCode)}
                        </Text>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>

            <Divider label="Retraits précédents" labelPosition="left" />
            {w.previous.length === 0 ? (
              <Text size="sm" c="dimmed">
                {w.intercessor ? "Aucun autre retrait pour cet intercesseur." : "Aucun autre retrait pour cette branche."}
              </Text>
            ) : (
              <Table.ScrollContainer minWidth={380}>
                <Table verticalSpacing={4}>
                  <Table.Tbody>
                    {w.previous.map((p) => (
                      <Table.Tr key={p.id}>
                        <Table.Td>
                          <Anchor
                            component="button"
                            type="button"
                            size="sm"
                            onClick={() => onOpen(p.id)}
                          >
                            {formatDateTime(p.createdAt)}
                          </Anchor>
                        </Table.Td>
                        <Table.Td>
                          {formatMoney(p.amount, w.currencyCode)}
                          {p.feeAmount > 0 && (
                            <Text size="xs" c="dimmed">
                              net {formatMoney(p.netAmount, w.currencyCode)}
                            </Text>
                          )}
                        </Table.Td>
                        <Table.Td>
                          <StatusBadge value={withdrawalStatus[p.status]} />
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            )}
          </Stack>
        )}
      </Drawer>

      <Modal
        opened={Boolean(action)}
        onClose={() => {
          setAction(null);
          setValue("");
        }}
        title={text?.title}
        centered
      >
        {text && (
          <Stack>
            <Text size="sm" c="dimmed">
              {text.help}
            </Text>
            {action === "pay" && w && (
              <Alert color="green" variant="light">
                Montant net à verser :{" "}
                <Text span fw={700}>
                  {formatMoney(w.netAmount, w.currencyCode)}
                </Text>
                {w.feeAmount > 0 &&
                  ` (demandé ${formatMoney(w.amount, w.currencyCode)}, frais de retrait ${formatMoney(w.feeAmount, w.currencyCode)})`}
              </Alert>
            )}
            {text.multiline ? (
              <Textarea
                label={text.field}
                required
                autosize
                minRows={3}
                maxLength={500}
                value={value}
                onChange={(e) => setValue(e.currentTarget.value)}
              />
            ) : (
              <TextInput
                label={text.field}
                required
                maxLength={120}
                value={value}
                onChange={(e) => setValue(e.currentTarget.value)}
              />
            )}
            <Group justify="flex-end">
              <Button
                variant="default"
                onClick={() => {
                  setAction(null);
                  setValue("");
                }}
              >
                Retour
              </Button>
              <Button
                color={text.color}
                disabled={!valid}
                loading={run.isPending}
                onClick={() =>
                  run.mutate({
                    path: action!,
                    body:
                      action === "pay"
                        ? { providerReference: trimmed }
                        : { reason: trimmed },
                  })
                }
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
