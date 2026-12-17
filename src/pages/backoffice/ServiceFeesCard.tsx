import {
  Button,
  Card,
  Group,
  Radio,
  Skeleton,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/api/client";
import { useT } from "@/i18n";
import { formatMoney } from "@/utils/format";
import { notifyError, notifySuccess } from "@/utils/notify";
import { type FeeBearer, serviceFeeExample } from "@/utils/serviceFee";

interface ServiceFeeSettings {
  seedFeeBearer: FeeBearer;
  shopFeeBearer: FeeBearer;
  ticketFeeBearer: FeeBearer;
  providerFeesPaidBy?: "PAYER" | "PLATFORM";
  rates: { seed: number; shop: number; ticket: number };
  currencyCode: string;
  currencySymbol: string;
  currencyDecimals: number;
}

type Kind = "seed" | "shop" | "ticket";
type Choices = Record<Kind, FeeBearer>;
const KINDS: Kind[] = ["seed", "shop", "ticket"];
const EXAMPLE_PRICE = 10000;

/** Paramètres du ministère : qui paie les frais de service (semences, boutique, billets). */
export function ServiceFeesCard({ orgId }: { orgId: string }) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["organizations", orgId, "service-fees"],
    queryFn: () =>
      api.get<ServiceFeeSettings>(`/organizations/${orgId}/service-fees`),
  });
  // Choix en cours de modification ; null tant que rien n'est changé (on lit alors les valeurs du serveur)
  const [draft, setDraft] = useState<Choices | null>(null);
  const saved: Choices | null = query.data
    ? {
        seed: query.data.seedFeeBearer,
        shop: query.data.shopFeeBearer,
        ticket: query.data.ticketFeeBearer,
      }
    : null;
  const choices = draft ?? saved;
  const setChoices = setDraft;

  const save = useMutation({
    mutationFn: (c: Choices) =>
      api.patch<ServiceFeeSettings>(`/organizations/${orgId}/service-fees`, {
        seedFeeBearer: c.seed,
        shopFeeBearer: c.shop,
        ticketFeeBearer: c.ticket,
      }),
    onSuccess: async (data) => {
      notifySuccess(t("settings.fees.saved"));
      queryClient.setQueryData(["organizations", orgId, "service-fees"], data);
      setDraft(null);
    },
    onError: notifyError,
  });

  const data = query.data;
  // Compte FineoPay actuel : le fidèle paie les frais FineoPay, aucun frais de service pour l'instant
  const inactive = !!data && data.providerFeesPaidBy !== "PLATFORM";
  const dirty =
    !!draft &&
    !!saved &&
    (draft.seed !== saved.seed ||
      draft.shop !== saved.shop ||
      draft.ticket !== saved.ticket);

  return (
    <Card withBorder radius="lg">
      <Stack>
        <div>
          <Title order={4}>{t("settings.fees.title")}</Title>
          <Text size="sm" c="dimmed">
            {t("settings.fees.help")}
          </Text>
        </div>
        {inactive && (
          <Text size="sm" fw={500} c="orange">
            {t("settings.fees.inactive")}
          </Text>
        )}
        {query.isLoading || !data || !choices ? (
          <Skeleton h={120} />
        ) : (
          KINDS.map((kind) => {
            const rate = data.rates[kind];
            const money = (n: number) => formatMoney(n, data.currencySymbol);
            const ex = serviceFeeExample(EXAMPLE_PRICE, rate, choices[kind]);
            return (
              <Radio.Group
                key={kind}
                label={`${t(`settings.fees.kind.${kind}`)} (${rate} %)`}
                value={choices[kind]}
                onChange={(v) =>
                  setChoices({ ...choices, [kind]: v as FeeBearer })
                }
              >
                <Stack mt="xs" gap="xs">
                  <Radio value="PAYER" label={t("settings.fees.payer")} />
                  <Radio
                    value="ORGANIZATION"
                    label={t("settings.fees.organization")}
                  />
                </Stack>
                <Text size="xs" c="dimmed" mt={6}>
                  {t(
                    `settings.fees.example.${choices[kind] === "PAYER" ? "payer" : "organization"}`,
                    {
                      item: t(`settings.fees.item.${kind}`),
                      price: money(EXAMPLE_PRICE),
                      total: money(ex.total),
                      net: money(ex.net),
                    },
                  )}
                </Text>
              </Radio.Group>
            );
          })
        )}
        <Group justify="flex-end">
          <Button
            loading={save.isPending}
            disabled={!dirty}
            onClick={() => choices && save.mutate(choices)}
          >
            {t("common.save")}
          </Button>
        </Group>
      </Stack>
    </Card>
  );
}
