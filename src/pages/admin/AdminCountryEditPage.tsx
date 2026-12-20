import {
  Alert,
  Anchor,
  Badge,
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
import { usePspStatus, useRegisterPspWebhook } from '@/api/psp';
import type { Country, PaymentMethod, PaymentMethodType } from '@/api/types';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { formatMoney } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';
import { CountryCitiesSection } from '@/pages/admin/CountryCitiesSection';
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
  paymentProvider: 'FINEOPAY_LINK' | 'FINEOPAY_PSP';
  cardSeedServiceFeeRate: number;
  cardShopServiceFeeRate: number;
  cardTicketServiceFeeRate: number;
  cardOfferingServiceFeeRate: number;
  offeringServiceFeeRate: number;
  seedServiceFeeRate: number;
  shopServiceFeeRate: number;
  ticketServiceFeeRate: number;
  withdrawalFeeRate: number;
  providerFeeRate: number | '';
  minWithdrawalAmount: number | '';
  helpLines: { label: string; labelEn: string; phone: string }[];
  intercessorsPerRequestMax: number;
  requestsPerIntercessorMax: number;
  servantAudioMaxMinutes: number;
  servantVideoMaxMinutes: number;
  prayerDeleteCooldownDays: number;
  testimonyAutoPublish: boolean;
  wallAutoPublish: boolean;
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
  paymentProvider: 'FINEOPAY_LINK',
  cardSeedServiceFeeRate: 5,
  cardShopServiceFeeRate: 7,
  cardTicketServiceFeeRate: 10,
  cardOfferingServiceFeeRate: 5,
  offeringServiceFeeRate: 5,
  seedServiceFeeRate: 5,
  shopServiceFeeRate: 7,
  ticketServiceFeeRate: 10,
  withdrawalFeeRate: 0,
  providerFeeRate: '',
  minWithdrawalAmount: '',
  helpLines: [],
  intercessorsPerRequestMax: 10,
  requestsPerIntercessorMax: 15,
  servantAudioMaxMinutes: 90,
  servantVideoMaxMinutes: 30,
  prayerDeleteCooldownDays: 7,
  testimonyAutoPublish: true,
  wallAutoPublish: true,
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
      intercessorsPerRequestMax: (v) => (Number.isInteger(v) && v >= 1 && v <= 100 ? null : 'Entier de 1 à 100'),
      requestsPerIntercessorMax: (v) => (Number.isInteger(v) && v >= 1 && v <= 100 ? null : 'Entier de 1 à 100'),
      servantAudioMaxMinutes: (v) => (Number.isInteger(v) && v >= 1 && v <= 240 ? null : 'Entier de 1 à 240'),
      servantVideoMaxMinutes: (v) => (Number.isInteger(v) && v >= 1 && v <= 120 ? null : 'Entier de 1 à 120'),
      prayerDeleteCooldownDays: (v) => (Number.isInteger(v) && v >= 0 && v <= 90 ? null : 'Entier de 0 à 90'),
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
        paymentProvider: c.paymentProvider ?? 'FINEOPAY_LINK',
        cardSeedServiceFeeRate: Number(c.cardSeedServiceFeeRate ?? 5),
        cardShopServiceFeeRate: Number(c.cardShopServiceFeeRate ?? 7),
        cardTicketServiceFeeRate: Number(c.cardTicketServiceFeeRate ?? 10),
        cardOfferingServiceFeeRate: Number(c.cardOfferingServiceFeeRate ?? 5),
        offeringServiceFeeRate: Number(c.offeringServiceFeeRate ?? 5),
        seedServiceFeeRate: Number(c.seedServiceFeeRate),
        shopServiceFeeRate: Number(c.shopServiceFeeRate),
        ticketServiceFeeRate: Number(c.ticketServiceFeeRate),
        withdrawalFeeRate: Number(c.withdrawalFeeRate ?? 0),
        providerFeeRate: c.providerFeeRate === null ? '' : Number(c.providerFeeRate),
        minWithdrawalAmount: c.minWithdrawalAmount == null ? '' : Number(c.minWithdrawalAmount),
        intercessorsPerRequestMax: c.intercessorsPerRequestMax ?? 10,
        requestsPerIntercessorMax: c.requestsPerIntercessorMax ?? 15,
        servantAudioMaxMinutes: c.servantAudioMaxMinutes ?? 90,
        servantVideoMaxMinutes: c.servantVideoMaxMinutes ?? 30,
        prayerDeleteCooldownDays: c.prayerDeleteCooldownDays ?? 7,
        testimonyAutoPublish: c.testimonyAutoPublish ?? true,
        wallAutoPublish: c.wallAutoPublish ?? true,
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
  const isPsp = form.values.paymentProvider === 'FINEOPAY_PSP';
  const psp = usePspStatus(isPsp);
  const registerWebhook = useRegisterPspWebhook();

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
              <Title order={5}>Agrégateur de paiement</Title>
              <Radio.Group
                value={form.values.paymentProvider}
                onChange={(v) => form.setFieldValue('paymentProvider', v as 'FINEOPAY_LINK' | 'FINEOPAY_PSP')}
              >
                <Stack mt="xs" gap="xs">
                  <Radio value="FINEOPAY_LINK" label="FineoPay Lien (page de paiement hébergée, intégration actuelle)" />
                  <Radio value="FINEOPAY_PSP" label="FineoPay PSP (le fidèle choisit son moyen de paiement dans l’application)" />
                </Stack>
              </Radio.Group>
              <Alert color="orange" variant="light" radius="md">
                La bascule s’applique aux <b>nouveaux paiements</b> : un paiement déjà en cours se termine avec l’agrégateur qui l’a créé. Les retraits des ministères restent manuels.
              </Alert>
              {isPsp && (
                <Card withBorder radius="md" p="sm">
                  <Stack gap="xs">
                    <Group gap="xs">
                      <Text size="sm" fw={600}>
                        État de FineoPay PSP
                      </Text>
                      {psp.data && (
                        <>
                          <Badge color={psp.data.configured ? 'green' : 'red'} variant="light">
                            Clé API : {psp.data.configured ? 'présente' : 'absente'}
                          </Badge>
                          <Badge color={psp.data.environment === 'live' ? 'red' : 'blue'} variant="light">
                            Environnement : {psp.data.environment}
                          </Badge>
                          <Badge color={psp.data.webhookSecretConfigured ? 'green' : 'orange'} variant="light">
                            Secret de webhook : {psp.data.webhookSecretConfigured ? 'présent' : 'absent'}
                          </Badge>
                        </>
                      )}
                    </Group>
                    {psp.isLoading && <Text size="sm" c="dimmed">Lecture de la configuration…</Text>}
                    {psp.data && !psp.data.configured && (
                      <Text size="sm" c="red">
                        La clé PSP n’est pas configurée sur le serveur : l’activation sera refusée (voir deploy/README.md).
                      </Text>
                    )}
                    {psp.data && (
                      <Text size="sm">
                        Canaux actifs {psp.data.channelsSource === 'live' ? '(lus en direct)' : psp.data.channelsSource === 'default' ? '(lecture impossible : liste par défaut)' : ''} :{' '}
                        {psp.data.channels.length ? psp.data.channels.map((c) => `${c.name} (${c.type === 'card' ? 'carte' : 'Mobile Money'})`).join(', ') : 'aucun'}
                      </Text>
                    )}
                    {psp.data && (
                      <Group gap="sm">
                        <Button
                          size="xs"
                          variant="light"
                          disabled={!psp.data.configured}
                          loading={registerWebhook.isPending}
                          onClick={() => registerWebhook.mutate(undefined, { onSuccess: () => notifySuccess('Webhook enregistré chez FineoPay.'), onError: notifyError })}
                        >
                          Enregistrer le webhook chez FineoPay
                        </Button>
                        <Text size="xs" c="dimmed">
                          {psp.data.webhookUrl} — action manuelle, jamais automatique.
                        </Text>
                      </Group>
                    )}
                  </Stack>
                </Card>
              )}
            </Stack>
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
                <NumberInput label={isPsp ? 'Semences, Mobile Money (%)' : 'Semences (%)'} disabled={!feesActive} min={0} max={50} decimalScale={2} {...form.getInputProps('seedServiceFeeRate')} />
                <NumberInput label={isPsp ? 'Boutique, Mobile Money (%)' : 'Boutique (%)'} disabled={!feesActive} min={0} max={50} decimalScale={2} {...form.getInputProps('shopServiceFeeRate')} />
                <NumberInput label={isPsp ? 'Billets, Mobile Money (%)' : 'Billets (%)'} disabled={!feesActive} min={0} max={50} decimalScale={2} {...form.getInputProps('ticketServiceFeeRate')} />
                <NumberInput label={isPsp ? 'Frais de service offrandes, Mobile Money (%)' : 'Frais de service offrandes (%)'} disabled={!feesActive} min={0} max={50} decimalScale={2} {...form.getInputProps('offeringServiceFeeRate')} />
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
              {isPsp && (
                <>
                  <Text size="sm" c="dimmed">
                    Avec FineoPay PSP le moyen de paiement est choisi avant de payer : les frais peuvent dépendre de son type. Les taux ci-dessus s’appliquent au Mobile Money, ceux-ci aux cartes.
                  </Text>
                  <SimpleGrid cols={{ base: 1, sm: 3 }}>
                    <NumberInput label="Semences, carte (%)" disabled={!feesActive} min={0} max={50} decimalScale={2} {...form.getInputProps('cardSeedServiceFeeRate')} />
                    <NumberInput label="Boutique, carte (%)" disabled={!feesActive} min={0} max={50} decimalScale={2} {...form.getInputProps('cardShopServiceFeeRate')} />
                    <NumberInput label="Billets, carte (%)" disabled={!feesActive} min={0} max={50} decimalScale={2} {...form.getInputProps('cardTicketServiceFeeRate')} />
                    <NumberInput label="Frais de service offrandes, carte (%)" disabled={!feesActive} min={0} max={50} decimalScale={2} {...form.getInputProps('cardOfferingServiceFeeRate')} />
                  </SimpleGrid>
                </>
              )}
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
              <Title order={5}>Serviteurs de Dieu</Title>
              <SimpleGrid cols={{ base: 1, sm: 2 }}>
                <NumberInput
                  label="Durée max. audio des serviteurs (min)"
                  description="Durée maximale d’un message audio publié par un serviteur de ce pays (1 à 240, défaut 90)"
                  min={1}
                  max={240}
                  allowDecimal={false}
                  {...form.getInputProps('servantAudioMaxMinutes')}
                />
                <NumberInput
                  label="Durée max. vidéo des serviteurs (min)"
                  description="Durée maximale d’un message vidéo publié par un serviteur de ce pays (1 à 120, défaut 30)"
                  min={1}
                  max={120}
                  allowDecimal={false}
                  {...form.getInputProps('servantVideoMaxMinutes')}
                />
              </SimpleGrid>
            </Stack>
            <Stack gap="xs">
              <Title order={5}>Intercession</Title>
              <SimpleGrid cols={{ base: 1, sm: 2 }}>
                <NumberInput
                  label="Intercesseurs max. par sujet"
                  description="Nombre d’intercesseurs qui peuvent porter un même sujet (1 à 100)"
                  min={1}
                  max={100}
                  allowDecimal={false}
                  {...form.getInputProps('intercessorsPerRequestMax')}
                />
                <NumberInput
                  label="Sujets en cours max. par intercesseur"
                  description="Nombre de sujets qu’un intercesseur peut porter en même temps (1 à 100)"
                  min={1}
                  max={100}
                  allowDecimal={false}
                  {...form.getInputProps('requestsPerIntercessorMax')}
                />
                <NumberInput
                  label="Blocage après suppression d’un sujet porté (jours)"
                  description="Si un fidèle supprime un sujet que des intercesseurs portent, il ne peut plus envoyer de demande pendant ce délai (0 : aucun blocage)"
                  min={0}
                  max={90}
                  allowDecimal={false}
                  {...form.getInputProps('prayerDeleteCooldownDays')}
                />
              </SimpleGrid>
              <Text size="sm" c="dimmed">
                Publication automatique : un texte est publié tout de suite s’il ne contient ni lien, ni numéro de
                téléphone, ni e-mail, ni mot blessant ; sinon, il attend votre validation. Les fidèles peuvent toujours
                signaler : au 3e signalement, le texte est masqué en attendant votre décision.
              </Text>
              <Switch
                label="Publier automatiquement les témoignages de prière exaucée"
                description="Désactivé : chaque témoignage public attend votre validation."
                {...form.getInputProps('testimonyAutoPublish', { type: 'checkbox' })}
              />
              <Switch
                label="Publier automatiquement les publications du mur sans église"
                description="Désactivé : chaque publication sans église attend votre validation. Avec une église, c’est elle qui valide."
                {...form.getInputProps('wallAutoPublish', { type: 'checkbox' })}
              />
            </Stack>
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

      {!isNew && query.data && <CountryCitiesSection countryId={query.data.id} />}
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
