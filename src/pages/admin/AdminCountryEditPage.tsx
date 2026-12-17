import {
  Anchor,
  Button,
  Card,
  Group,
  Modal,
  NumberInput,
  Radio,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Table,
  TagsInput,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconArrowLeft, IconPlus } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '@/api/client';
import type { Country, PaymentMethod, PaymentMethodType } from '@/api/types';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { formatMoney } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';
import { serviceFeeOf } from '@/utils/serviceFee';

interface CountryForm {
  iso2: string;
  iso3: string;
  name: string;
  /** Nom anglais (app en anglais) ; vide : le nom français est utilisé */
  nameEn: string;
  phoneCode: string;
  phoneLength: number;
  currencyCode: string;
  currencySymbol: string;
  currencyDecimals: number;
  timezone: string;
  defaultLocale: string;
  flag: string;
  suggestedAmounts: string[];
  minAmount: number;
  maxAmount: number;
  providerFeesPaidBy: 'PAYER' | 'PLATFORM';
  seedServiceFeeRate: number;
  shopServiceFeeRate: number;
  ticketServiceFeeRate: number;
  withdrawalFeeRate: number;
  providerFeeRate: number | '';
  minWithdrawalAmount: number | '';
  helpLines: { label: string; labelEn: string; phone: string }[];
  isActive: boolean;
}

const empty: CountryForm = {
  iso2: '',
  iso3: '',
  name: '',
  nameEn: '',
  phoneCode: '+',
  phoneLength: 10,
  currencyCode: 'XOF',
  currencySymbol: 'FCFA',
  currencyDecimals: 0,
  timezone: 'Africa/Abidjan',
  defaultLocale: 'fr',
  flag: '',
  suggestedAmounts: ['500', '1000', '2000', '5000'],
  minAmount: 100,
  maxAmount: 1_000_000,
  providerFeesPaidBy: 'PAYER',
  seedServiceFeeRate: 5,
  shopServiceFeeRate: 7,
  ticketServiceFeeRate: 10,
  withdrawalFeeRate: 0,
  providerFeeRate: '',
  minWithdrawalAmount: '',
  helpLines: [],
  isActive: false,
};

const timezones = Intl.supportedValuesOf('timeZone');

export function AdminCountryEditPage() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [methodModal, setMethodModal] = useState(false);

  const query = useQuery({
    queryKey: ['admin', 'countries', id],
    queryFn: () => api.get<Country>(`/admin/countries/${id}`),
    enabled: !isNew,
  });

  const form = useForm<CountryForm>({
    initialValues: empty,
    validate: {
      iso2: (v) => (/^[A-Z]{2}$/.test(v) ? null : '2 lettres majuscules'),
      iso3: (v) => (/^[A-Z]{3}$/.test(v) ? null : '3 lettres majuscules'),
      name: (v) => (v.trim().length >= 2 ? null : 'Ajoutez un nom (2 caractères au moins).'),
      phoneCode: (v) => (/^\+\d{1,4}$/.test(v) ? null : 'Format : +225'),
      currencyCode: (v) => (/^[A-Z]{3}$/.test(v) ? null : '3 lettres, ex : XOF'),
      suggestedAmounts: (v, values) =>
        !v.every((a) => Number(a) > 0)
          ? 'Montants positifs uniquement'
          : v.every((a) => Number(a) >= values.minAmount && Number(a) <= values.maxAmount)
            ? null
            : 'Chaque montant suggéré doit être entre le minimum et le maximum',
      maxAmount: (v, values) => (v > values.minAmount ? null : 'Doit dépasser le minimum'),
    },
  });

  useEffect(() => {
    if (query.data) {
      const c = query.data;
      // Seulement les champs du formulaire (l'API refuse les champs inconnus : id, dates…)
      const known = Object.fromEntries(Object.keys(empty).map((k) => [k, c[k as keyof Country]])) as unknown as CountryForm;
      form.setValues({
        ...known,
        nameEn: c.nameEn ?? '',
        flag: c.flag ?? '',
        suggestedAmounts: c.suggestedAmounts.map((a) => String(Number(a))),
        minAmount: Number(c.minAmount),
        maxAmount: Number(c.maxAmount),
        providerFeesPaidBy: c.providerFeesPaidBy ?? 'PAYER',
        seedServiceFeeRate: Number(c.seedServiceFeeRate),
        shopServiceFeeRate: Number(c.shopServiceFeeRate),
        ticketServiceFeeRate: Number(c.ticketServiceFeeRate),
        withdrawalFeeRate: Number(c.withdrawalFeeRate ?? 0),
        providerFeeRate: c.providerFeeRate === null ? '' : Number(c.providerFeeRate),
        minWithdrawalAmount: c.minWithdrawalAmount == null ? '' : Number(c.minWithdrawalAmount),
        helpLines: (c.helpLines ?? []).map((l) => ({ label: l.label, labelEn: l.labelEn ?? '', phone: l.phone })),
      });
      form.resetDirty();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data]);

  const save = useMutation({
    mutationFn: (values: CountryForm) => {
      const { iso2, ...rest } = values;
      const body = {
        ...rest,
        nameEn: rest.nameEn.trim() || null,
        flag: rest.flag || undefined,
        suggestedAmounts: rest.suggestedAmounts.map(Number),
        providerFeeRate: rest.providerFeeRate === '' ? null : rest.providerFeeRate,
        minWithdrawalAmount: rest.minWithdrawalAmount === '' ? null : rest.minWithdrawalAmount,
        helpLines: rest.helpLines
          .filter((l) => l.label.trim() && l.phone.trim())
          .map((l) => ({ label: l.label.trim(), labelEn: l.labelEn.trim() || undefined, phone: l.phone.trim() })),
      };
      return isNew
        ? api.post<Country>('/admin/countries', { ...body, iso2 })
        : api.patch<Country>(`/admin/countries/${id}`, body);
    },
    onSuccess: async (country) => {
      notifySuccess('Pays enregistré.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'countries'] });
      await queryClient.invalidateQueries({ queryKey: ['countries'] });
      if (isNew) navigate(`/admin/countries/${country.id}`, { replace: true });
    },
    onError: notifyError,
  });

  const toggleMethod = useMutation({
    mutationFn: (m: PaymentMethod) => api.patch(`/admin/countries/${id}/payment-methods/${m.id}`, { isActive: !m.isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'countries'] }),
    onError: notifyError,
  });

  const feesActive = form.values.providerFeesPaidBy === 'PLATFORM';

  if (!isNew && query.isLoading) return <LoadingState />;
  if (!isNew && query.error) return <ErrorState error={query.error} />;

  return (
    <>
      <Anchor component={Link} to="/admin/countries" size="sm" mb="sm" display="inline-flex" style={{ alignItems: 'center', gap: 4 }}>
        <IconArrowLeft size={14} /> Pays
      </Anchor>
      <PageHeader title={isNew ? 'Ajouter un pays' : `${query.data?.flag ?? ''} ${query.data?.name ?? ''}`} />

      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Card withBorder radius="lg" mb="lg">
          <Stack>
            <Switch label="Pays actif (ouvert aux inscriptions et aux paiements)" {...form.getInputProps('isActive', { type: 'checkbox' })} />
            <SimpleGrid cols={{ base: 1, sm: 5 }}>
              <TextInput label="Nom" {...form.getInputProps('name')} />
              <TextInput label="Nom en anglais" placeholder="Vide : nom français" {...form.getInputProps('nameEn')} />
              <TextInput label="Code ISO (2)" disabled={!isNew} {...form.getInputProps('iso2')} />
              <TextInput label="Code ISO (3)" {...form.getInputProps('iso3')} />
              <TextInput label="Drapeau (emoji)" {...form.getInputProps('flag')} />
            </SimpleGrid>
            <SimpleGrid cols={{ base: 1, sm: 4 }}>
              <TextInput label="Indicatif" {...form.getInputProps('phoneCode')} />
              <NumberInput label="Chiffres du numéro" min={4} max={15} {...form.getInputProps('phoneLength')} />
              <Select label="Fuseau horaire" searchable data={timezones} {...form.getInputProps('timezone')} />
              <TextInput label="Langue" {...form.getInputProps('defaultLocale')} />
            </SimpleGrid>
            <SimpleGrid cols={{ base: 1, sm: 3 }}>
              <TextInput label="Devise (ISO)" {...form.getInputProps('currencyCode')} />
              <TextInput label="Symbole" {...form.getInputProps('currencySymbol')} />
              <NumberInput label="Décimales" min={0} max={3} {...form.getInputProps('currencyDecimals')} />
            </SimpleGrid>
            <Stack gap="xs">
              <Title order={5}>Frais de service</Title>
              <Radio.Group
                label="Frais FineoPay payés par"
                value={form.values.providerFeesPaidBy}
                onChange={(v) => form.setFieldValue('providerFeesPaidBy', v as 'PAYER' | 'PLATFORM')}
              >
                <Stack mt="xs" gap="xs">
                  <Radio value="PAYER" label="Le fidèle, sur la page FineoPay (compte actuel) — les frais de service Eclesify sont désactivés" />
                  <Radio value="PLATFORM" label="Eclesify (les frais de service s’ajoutent au prix)" />
                </Stack>
              </Radio.Group>
              {form.values.providerFeesPaidBy === 'PAYER' && (
                <Text size="sm" c="orange" fw={500}>
                  Les taux semences, boutique et billets ci-dessous ne s’appliquent pas tant que le fidèle paie les frais FineoPay : aucun frais de service n’est ajouté, quels que soient les taux et le choix des ministères. Les frais de retrait restent appliqués.
                </Text>
              )}
              <Text size="sm" c="dimmed">
                Frais de service = frais FineoPay + commission Eclesify. Ils se calculent toujours sur le prix (semence, article, billet), arrondis au franc supérieur. Chaque ministère choisit s’il les fait payer au fidèle ou s’il les prend en charge.
              </Text>
              <SimpleGrid cols={{ base: 1, sm: 5 }}>
                <NumberInput label="Semences (%)" disabled={!feesActive} min={0} max={50} decimalScale={2} {...form.getInputProps('seedServiceFeeRate')} />
                <NumberInput label="Boutique (%)" disabled={!feesActive} min={0} max={50} decimalScale={2} {...form.getInputProps('shopServiceFeeRate')} />
                <NumberInput label="Billets (%)" disabled={!feesActive} min={0} max={50} decimalScale={2} {...form.getInputProps('ticketServiceFeeRate')} />
                <NumberInput
                  label="Retraits (%)"
                  description="Déduits du montant retiré par le ministère"
                  min={0}
                  max={50}
                  decimalScale={2}
                  {...form.getInputProps('withdrawalFeeRate')}
                />
                <NumberInput
                  label="Taux FineoPay estimé (%)"
                  description="Suivi seulement : sert à estimer la part FineoPay et la part Eclesify"
                  min={0}
                  max={50}
                  decimalScale={2}
                  placeholder="Inconnu"
                  disabled={!feesActive}
                  {...form.getInputProps('providerFeeRate')}
                />
              </SimpleGrid>
              <Text size="sm">
                Retrait de {formatMoney(100000, form.values.currencySymbol)} : frais{' '}
                {formatMoney(serviceFeeOf(100000, Number(form.values.withdrawalFeeRate) || 0), form.values.currencySymbol)}, versé{' '}
                {formatMoney(100000 - serviceFeeOf(100000, Number(form.values.withdrawalFeeRate) || 0), form.values.currencySymbol)}.
              </Text>
              <Text size="sm">
                {feesActive ? '' : '(Désactivé en mode fidèle : aucun frais de service n’est ajouté.) '}
                Exemple pour {formatMoney(10000, form.values.currencySymbol)} : semence, frais{' '}
                {formatMoney(serviceFeeOf(10000, Number(form.values.seedServiceFeeRate) || 0), form.values.currencySymbol)} ; boutique, frais{' '}
                {formatMoney(serviceFeeOf(10000, Number(form.values.shopServiceFeeRate) || 0), form.values.currencySymbol)} ; billet, frais{' '}
                {formatMoney(serviceFeeOf(10000, Number(form.values.ticketServiceFeeRate) || 0), form.values.currencySymbol)}.
                {typeof form.values.providerFeeRate === 'number' && form.values.providerFeeRate > 0
                  ? ` Sur une semence de 10 000, part FineoPay estimée : ${formatMoney(
                      Math.min(
                        Math.round(((10000 + serviceFeeOf(10000, Number(form.values.seedServiceFeeRate) || 0)) * form.values.providerFeeRate) / 100),
                        serviceFeeOf(10000, Number(form.values.seedServiceFeeRate) || 0),
                      ),
                      form.values.currencySymbol,
                    )}, reste pour Eclesify.`
                  : ''}
              </Text>
            </Stack>
            <SimpleGrid cols={{ base: 1, sm: 3 }}>
              <TagsInput label="Montants suggérés pour une semence" description="Entrée pour valider chaque montant" {...form.getInputProps('suggestedAmounts')} />
              <NumberInput label="Montant minimum" min={1} thousandSeparator=" " {...form.getInputProps('minAmount')} />
              <NumberInput label="Montant maximum" min={1} thousandSeparator=" " {...form.getInputProps('maxAmount')} />
            </SimpleGrid>
            <SimpleGrid cols={{ base: 1, sm: 3 }}>
              <NumberInput
                label="Retrait minimum"
                description="Montant minimum d’une demande de retrait des ministères (vide : aucun minimum)"
                min={0}
                thousandSeparator=" "
                placeholder="Aucun minimum"
                {...form.getInputProps('minWithdrawalAmount')}
              />
            </SimpleGrid>
            <Stack gap="xs">
              <Title order={5}>Numéros d’aide (détresse)</Title>
              <Text size="sm" c="dimmed">
                Affichés avec douceur quand une demande de prière évoque une grande détresse. Saisissez uniquement des numéros que vous avez vérifiés pour ce pays ; sans numéro, l’application conseille d’appeler les urgences locales ou une personne de confiance.
              </Text>
              {form.values.helpLines.map((_, i) => (
                <Group key={i} align="flex-end" wrap="wrap">
                  <TextInput label="Nom du service" placeholder="Ex. : ligne d’écoute" style={{ flex: 2, minWidth: 180 }} {...form.getInputProps(`helpLines.${i}.label`)} />
                  <TextInput label="Nom en anglais" placeholder="Facultatif" style={{ flex: 2, minWidth: 180 }} {...form.getInputProps(`helpLines.${i}.labelEn`)} />
                  <TextInput label="Numéro" style={{ flex: 1, minWidth: 140 }} {...form.getInputProps(`helpLines.${i}.phone`)} />
                  <Button variant="subtle" color="gray" onClick={() => form.removeListItem('helpLines', i)}>
                    Retirer
                  </Button>
                </Group>
              ))}
              <Group>
                <Button variant="light" size="xs" leftSection={<IconPlus size={14} />} disabled={form.values.helpLines.length >= 6} onClick={() => form.insertListItem('helpLines', { label: '', labelEn: '', phone: '' })}>
                  Ajouter un numéro
                </Button>
              </Group>
            </Stack>
            <Group justify="flex-end">
              <Button type="submit" loading={save.isPending}>
                Enregistrer
              </Button>
            </Group>
          </Stack>
        </Card>
      </form>

      {!isNew && query.data && (
        <Card withBorder radius="lg">
          <Group justify="space-between" mb="sm">
            <Title order={4}>Moyens de paiement</Title>
            <Button variant="light" size="xs" leftSection={<IconPlus size={14} />} onClick={() => setMethodModal(true)}>
              Ajouter
            </Button>
          </Group>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Nom</Table.Th>
                <Table.Th>Code</Table.Th>
                <Table.Th>Type</Table.Th>
                <Table.Th>Code FineoPay</Table.Th>
                <Table.Th>Actif</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {query.data.paymentMethods.map((m) => (
                <Table.Tr key={m.id}>
                  <Table.Td>{m.name}</Table.Td>
                  <Table.Td>{m.code}</Table.Td>
                  <Table.Td>{m.type === 'CARD' ? 'Carte' : 'Mobile Money'}</Table.Td>
                  <Table.Td>{m.fineopayCode ?? '—'}</Table.Td>
                  <Table.Td>
                    <Switch checked={m.isActive} onChange={() => toggleMethod.mutate(m)} />
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
          <PaymentMethodModal countryId={query.data.id} opened={methodModal} onClose={() => setMethodModal(false)} />
        </Card>
      )}
    </>
  );
}

function PaymentMethodModal({ countryId, opened, onClose }: { countryId: string; opened: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm({
    initialValues: { name: '', code: '', type: 'MOBILE_MONEY' as PaymentMethodType, fineopayCode: '' },
    validate: {
      name: (v) => (v.trim().length >= 2 ? null : 'Ajoutez un nom (2 caractères au moins).'),
      code: (v) => (/^[A-Z0-9_]{2,40}$/.test(v) ? null : 'Majuscules, chiffres et _ ; ex : ORANGE_MONEY'),
    },
  });
  const create = useMutation({
    mutationFn: (v: typeof form.values) =>
      api.post(`/admin/countries/${countryId}/payment-methods`, { ...v, fineopayCode: v.fineopayCode || undefined }),
    onSuccess: async () => {
      notifySuccess('Moyen de paiement ajouté.');
      form.reset();
      onClose();
      await queryClient.invalidateQueries({ queryKey: ['admin', 'countries'] });
    },
    onError: notifyError,
  });
  return (
    <Modal opened={opened} onClose={onClose} title="Ajouter un moyen de paiement">
      <form onSubmit={form.onSubmit((v) => create.mutate(v))}>
        <Stack>
          <TextInput label="Nom" placeholder="Orange Money" {...form.getInputProps('name')} />
          <TextInput label="Code" placeholder="ORANGE_MONEY" {...form.getInputProps('code')} />
          <Select
            label="Type"
            data={[
              { value: 'MOBILE_MONEY', label: 'Mobile Money' },
              { value: 'CARD', label: 'Carte bancaire' },
            ]}
            allowDeselect={false}
            {...form.getInputProps('type')}
          />
          <TextInput label="Code FineoPay (facultatif)" {...form.getInputProps('fineopayCode')} />
          <Button type="submit" loading={create.isPending}>
            Ajouter
          </Button>
        </Stack>
      </form>
    </Modal>
  );
}
