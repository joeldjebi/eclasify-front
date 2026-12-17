import {
  Autocomplete,
  Button,
  Group,
  Modal,
  NumberInput,
  SegmentedControl,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
} from "@mantine/core";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/api/client";
import {
  type CreateWithdrawalBody,
  type OrgBalances,
  type PayoutMethod,
  eligibleBranches,
  orgMoneyKey,
} from "@/api/withdrawals";
import { useT } from "@/i18n";
import { formatMoney } from "@/utils/format";
import { serviceFeeOf } from "@/utils/serviceFee";
import { notifyError, notifySuccess } from "@/utils/notify";

const OPERATORS = ["Orange Money", "MTN MoMo", "Moov Money", "Wave"];
const E164 = /^\+[1-9]\d{7,14}$/;
const IBAN_LIKE = /^[A-Za-z0-9 -]{8,40}$/;

/** Demande de retrait (monté à l'ouverture) : branche, montant (disponible et minimum rappelés), destination, titulaire. */
export function WithdrawalModal({
  orgId,
  balances,
  initialBranchId,
  onClose,
}: {
  orgId: string;
  balances: OrgBalances;
  initialBranchId: string | null;
  onClose: () => void;
}) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const eligible = eligibleBranches(balances);
  const [branchId, setBranchId] = useState<string | null>(
    () =>
      (eligible.find((b) => b.branchId === initialBranchId) ?? eligible[0])
        ?.branchId ?? null,
  );
  const [amount, setAmount] = useState<number | string>("");
  const [method, setMethod] = useState<PayoutMethod>("MOBILE_MONEY");
  const [provider, setProvider] = useState("");
  const [destination, setDestination] = useState("");
  const [holderName, setHolderName] = useState("");
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState(false);

  const money = (n: number) => formatMoney(n, balances);
  const branch = balances.branches.find((b) => b.branchId === branchId);
  const available = branch?.available ?? 0;
  const min = balances.minWithdrawalAmount;
  const value = typeof amount === "number" ? amount : Number.NaN;
  const feeRate = balances.withdrawalFeeRate ?? 0;
  const fee = Number.isFinite(value) ? serviceFeeOf(value, feeRate) : 0;
  const net = Number.isFinite(value) ? value - fee : 0;

  const errors = {
    amount:
      !Number.isFinite(value) || value <= 0
        ? t("seeds.modal.errAmount")
        : net <= 0
          ? t("seeds.modal.errNet")
          : min !== null && value < min
          ? t("seeds.modal.errMin", { min: money(min) })
          : value > available
            ? t("seeds.modal.errMax", { available: money(available) })
            : null,
    provider: provider.trim().length < 2 ? t("seeds.modal.errRequired") : null,
    destination:
      method === "MOBILE_MONEY"
        ? E164.test(destination.replace(/\s+/g, ""))
          ? null
          : t("seeds.modal.errPhone")
        : IBAN_LIKE.test(destination.trim())
          ? null
          : t("seeds.modal.errIban"),
    holderName:
      holderName.trim().length < 2 ? t("seeds.modal.errRequired") : null,
  };
  const valid = Boolean(branchId) && !Object.values(errors).some(Boolean);
  const show = (e: string | null) => (touched ? e : null);

  const create = useMutation({
    mutationFn: (body: CreateWithdrawalBody) =>
      api.post(`/organizations/${orgId}/withdrawals`, body),
    onSuccess: async () => {
      notifySuccess(t("seeds.modal.done"));
      await queryClient.invalidateQueries({ queryKey: orgMoneyKey(orgId) });
      onClose();
    },
    onError: notifyError,
  });

  const submit = () => {
    setTouched(true);
    if (!valid || !branchId) return;
    create.mutate({
      branchId,
      amount: value,
      method,
      provider: provider.trim(),
      destination:
        method === "MOBILE_MONEY"
          ? destination.replace(/\s+/g, "")
          : destination.trim(),
      holderName: holderName.trim(),
      ...(note.trim() ? { note: note.trim() } : {}),
    });
  };

  return (
    <Modal
      opened
      onClose={onClose}
      title={t("seeds.modal.title")}
      size="lg"
      centered
    >
      <Stack>
        <Text size="sm" c="dimmed">
          {t("seeds.modal.intro")}
        </Text>
        <Select
          label={t("seeds.modal.branch")}
          data={eligible.map((b) => ({
            value: b.branchId,
            label: t("seeds.modal.branchAvailable", {
              name: b.branchName,
              amount: money(b.available),
            }),
          }))}
          value={branchId}
          onChange={(v) => setBranchId(v)}
          allowDeselect={false}
        />
        <NumberInput
          label={t("seeds.modal.amount")}
          description={
            min !== null
              ? t("seeds.modal.amountHint", {
                  available: money(available),
                  min: money(min),
                })
              : t("seeds.modal.amountHintNoMin", {
                  available: money(available),
                })
          }
          value={amount}
          onChange={setAmount}
          min={0}
          max={available}
          decimalScale={balances.currencyDecimals}
          allowNegative={false}
          thousandSeparator=" "
          suffix={` ${balances.currencySymbol}`}
          error={show(errors.amount)}
          rightSectionWidth={110}
          rightSection={
            <Button
              variant="subtle"
              size="compact-xs"
              onClick={() => setAmount(available)}
            >
              {t("seeds.modal.all")}
            </Button>
          }
        />
        {Number.isFinite(value) && value > 0 && (
          <Stack gap={2} aria-live="polite">
            <Group justify="space-between">
              <Text size="sm">{t("seeds.modal.feeWithdrawn")}</Text>
              <Text size="sm">{money(value)}</Text>
            </Group>
            {feeRate > 0 && (
              <Group justify="space-between">
                <Text size="sm" c="dimmed">
                  {t("seeds.modal.feeLine", { rate: feeRate })}
                </Text>
                <Text size="sm" c="dimmed">
                  − {money(fee)}
                </Text>
              </Group>
            )}
            <Group justify="space-between">
              <Text size="sm" fw={600}>
                {t("seeds.modal.feeNet")}
              </Text>
              <Text size="sm" fw={600}>
                {money(Math.max(net, 0))}
              </Text>
            </Group>
          </Stack>
        )}
        <div>
          <Text size="sm" fw={500} mb={4}>
            {t("seeds.modal.method")}
          </Text>
          <SegmentedControl
            fullWidth
            value={method}
            onChange={(v) => {
              setMethod(v as PayoutMethod);
              setDestination("");
            }}
            data={[
              { value: "MOBILE_MONEY", label: t("seeds.method.MOBILE_MONEY") },
              {
                value: "BANK_TRANSFER",
                label: t("seeds.method.BANK_TRANSFER"),
              },
            ]}
          />
        </div>
        {method === "MOBILE_MONEY" ? (
          <Autocomplete
            label={t("seeds.modal.operator")}
            placeholder={t("seeds.modal.operatorPlaceholder")}
            data={OPERATORS}
            value={provider}
            onChange={setProvider}
            maxLength={80}
            error={show(errors.provider)}
          />
        ) : (
          <TextInput
            label={t("seeds.modal.bank")}
            value={provider}
            onChange={(e) => setProvider(e.currentTarget.value)}
            maxLength={80}
            error={show(errors.provider)}
          />
        )}
        <TextInput
          label={
            method === "MOBILE_MONEY"
              ? t("seeds.modal.phone")
              : t("seeds.modal.iban")
          }
          description={
            method === "MOBILE_MONEY" ? t("seeds.modal.phoneHint") : undefined
          }
          placeholder={method === "MOBILE_MONEY" ? "+225…" : undefined}
          value={destination}
          onChange={(e) => setDestination(e.currentTarget.value)}
          maxLength={60}
          error={show(errors.destination)}
        />
        <TextInput
          label={t("seeds.modal.holder")}
          value={holderName}
          onChange={(e) => setHolderName(e.currentTarget.value)}
          maxLength={120}
          error={show(errors.holderName)}
        />
        <Textarea
          label={t("seeds.modal.note")}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
          maxLength={280}
          autosize
          minRows={2}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            {t("seeds.modal.cancel")}
          </Button>
          <Button onClick={submit} loading={create.isPending}>
            {t("seeds.modal.submit")}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
