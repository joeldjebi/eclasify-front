import { Accordion, Alert, Group, Loader, Modal, Paper, SegmentedControl, Select, Stack, Text, Textarea, TextInput, Button } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useDebouncedValue } from '@mantine/hooks';
import { IconBroadcast, IconCalendarClock, IconCircleCheck, IconHelpCircle, IconInfoCircle, IconLink } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useState } from 'react';
import { api } from '@/api/client';
import { friendlyError } from '@/api/errors';
import type { LiveDetection, LiveManaged, LivePlatform } from '@/api/types';
import { LivePreview, PlatformIcon } from '@/components/Live';
import { useOrg } from '@/layouts/OrgContext';
import { livePlatforms, liveLinkHelp } from '@/utils/lives';
import { notifyError, notifySuccess } from '@/utils/notify';
import { localToIso, tzCity } from './teaching-editor/schedule';

/** Valeur de la liste « Branche » pour un live de tout le ministère. */
const WHOLE_ORG = '__org__';

export type LiveEditing = LiveManaged | 'new' | null;

interface Values {
  url: string;
  title: string;
  description: string;
  branch: string;
  when: 'now' | 'later';
  date: string;
  time: string;
}

/** Le texte saisi ressemble-t-il à un lien (avant d'interroger l'API) ? */
const looksLikeLink = (v: string) => /^(https?:\/\/)?[\w-]+(\.[\w-]+)+\/?\S*$/i.test(v.trim()) && v.trim().length > 8;

/**
 * Ajout ou modification d'un live : lien collé (plateforme reconnue automatiquement),
 * titre, description, branche, « Maintenant » ou « Programmer », aperçu du lecteur.
 */
export function LiveFormModal({
  editing,
  onClose,
  branchOptions,
  needsReview = false,
}: {
  editing: LiveEditing;
  onClose: () => void;
  /** Église non autorisée : le live sera relu par l'équipe Eclesify avant d'être visible */
  needsReview?: boolean;
  /** Branches que l'utilisateur peut choisir (avec « Tout le ministère » pour l'administrateur) */
  branchOptions: { value: string | null; label: string }[];
}) {
  const { org } = useOrg();
  const tz = org.country.timezone;
  const queryClient = useQueryClient();
  const existing = editing !== 'new' ? editing : null;
  const selectData = branchOptions.map((o) => ({ value: o.value ?? WHOLE_ORG, label: o.label }));
  // Date et heure : nouveau live « Programmer », ou live encore programmé (changer l'heure prévue)
  const needsSchedule = (values: Values) => (existing ? existing.status === 'SCHEDULED' : values.when === 'later');
  // Heure prévue d'origine, dans le fuseau du ministère
  const original = existing?.scheduledAt ? dayjs(existing.scheduledAt).tz(tz) : null;
  const isOriginalSchedule = (values: Values) =>
    Boolean(original) && values.date === original!.format('YYYY-MM-DD') && values.time === original!.format('HH:mm');

  const form = useForm<Values>({
    initialValues: { url: '', title: '', description: '', branch: '', when: 'now', date: '', time: '' },
    validate: {
      url: (v) => (v.trim() ? null : 'Collez le lien de votre live.'),
      title: (v) => (v.trim().length >= 2 ? null : 'Donnez un titre à votre live (ex : Culte du dimanche).'),
      branch: (v) => (v ? null : 'Choisissez la branche concernée.'),
      date: (v, values) => (needsSchedule(values) && !v ? 'Choisissez le jour.' : null),
      time: (v, values) => {
        if (!needsSchedule(values)) return null;
        if (!v) return 'Choisissez l’heure.';
        if (isOriginalSchedule(values)) return null;
        const iso = localToIso(values.date, v, tz);
        return iso && dayjs(iso).isAfter(dayjs()) ? null : 'Choisissez une date et une heure à venir.';
      },
    },
  });

  // (Ré)initialise le formulaire à chaque ouverture
  const [openedFor, setOpenedFor] = useState<LiveEditing>(null);
  if (editing !== openedFor) {
    setOpenedFor(editing);
    if (editing) {
      const local = original;
      form.setValues({
        url: existing?.url ?? '',
        title: existing?.title ?? '',
        description: existing?.description ?? '',
        branch: existing ? (existing.branchId ?? WHOLE_ORG) : (selectData[0]?.value ?? ''),
        when: existing?.status === 'SCHEDULED' ? 'later' : 'now',
        date: local?.format('YYYY-MM-DD') ?? '',
        time: local?.format('HH:mm') ?? '',
      });
      form.resetDirty();
      form.clearErrors();
    }
  }

  // Reconnaissance du lien (après une courte pause dans la saisie)
  const [debouncedUrl] = useDebouncedValue(form.values.url.trim(), 500);
  const unchangedUrl = existing && debouncedUrl === existing.url;
  const detect = useQuery({
    queryKey: ['live-streams', 'detect', debouncedUrl],
    queryFn: () => api.post<LiveDetection>('/live-streams/detect', { url: debouncedUrl }),
    enabled: editing !== null && looksLikeLink(debouncedUrl) && !unchangedUrl,
    retry: false,
    staleTime: 10 * 60_000,
  });
  const typing = form.values.url.trim() !== debouncedUrl;
  const detected: { platform: LivePlatform; url: string; embedUrl: string | null } | null = unchangedUrl
    ? existing
    : detect.data && !typing
      ? detect.data
      : null;
  const linkProblem =
    !typing && debouncedUrl && !unchangedUrl
      ? !looksLikeLink(debouncedUrl)
        ? 'Ce texte ne ressemble pas à un lien. Collez l’adresse complète de votre live.'
        : detect.error
          ? friendlyError(detect.error)
          : null
      : null;
  const checking = !unchangedUrl && (typing || detect.isFetching) && looksLikeLink(form.values.url);

  const save = useMutation({
    mutationFn: (v: Values) => {
      const scheduledAt = needsSchedule(v) ? localToIso(v.date, v.time, tz) : null;
      const branchId = v.branch === WHOLE_ORG ? null : v.branch;
      const url = detected?.url ?? v.url.trim();
      if (existing) {
        const body: Record<string, unknown> = { title: v.title.trim(), description: v.description.trim() || null };
        if (url !== existing.url) body.url = url;
        if (branchId !== existing.branchId) body.branchId = branchId;
        if (existing.status === 'SCHEDULED' && scheduledAt && !isOriginalSchedule(v)) body.scheduledAt = scheduledAt;
        return api.patch<LiveManaged>(`/live-streams/${existing.id}`, body);
      }
      return api.post<LiveManaged>(`/organizations/${org.id}/live-streams`, {
        url,
        title: v.title.trim(),
        description: v.description.trim() || undefined,
        branchId: branchId ?? undefined,
        platform: detected?.platform,
        ...(scheduledAt ? { scheduledAt } : { startNow: true }),
      });
    },
    onSuccess: async (live, v) => {
      notifySuccess(
        existing
          ? 'Live enregistré.'
          : v.when === 'now'
            ? 'Votre live est en ligne : les fidèles peuvent le suivre sur Eclesify.'
            : `Live programmé : il passera en direct automatiquement le ${dayjs(live.scheduledAt).tz(tz).format('D MMMM [à] HH:mm')}.`,
      );
      onClose();
      await queryClient.invalidateQueries({ queryKey: ['organizations', org.id, 'live-streams'] });
    },
    onError: notifyError,
  });

  const submitBlocked = Boolean(linkProblem) || checking || (!detected && looksLikeLink(form.values.url) && !detect.error);

  return (
    <Modal opened={editing !== null} onClose={onClose} title={existing ? 'Modifier le live' : 'Nouveau live'} size="lg">
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput
            label="Lien du live"
            description="Collez le lien de votre live YouTube, Facebook ou TikTok."
            placeholder="https://www.youtube.com/live/…"
            leftSection={detected ? <PlatformIcon platform={detected.platform} size={20} /> : <IconLink size={18} />}
            rightSection={checking ? <Loader size="xs" /> : null}
            data-autofocus
            {...form.getInputProps('url')}
          />
          {detected && !typing && (
            <Group gap={6} mt={-8}>
              <IconCircleCheck size={16} color="var(--mantine-color-green-7)" />
              <Text size="sm" c="green.8">
                Lien {livePlatforms[detected.platform].label} reconnu
              </Text>
            </Group>
          )}
          {linkProblem && (
            <Alert variant="light" color="orange" radius="md" icon={<IconInfoCircle size={18} />} mt={-6}>
              <Text size="sm">{linkProblem}</Text>
            </Alert>
          )}

          {needsReview && (!existing || existing.reviewStatus !== 'APPROVED') && (
            <Alert variant="light" color="blue" radius="md" icon={<IconInfoCircle size={18} />}>
              <Text size="sm">
                {existing
                  ? 'Ce live attend la validation de l’équipe Eclesify. Si vous changez le lien, il sera relu à nouveau.'
                  : 'Votre live sera relu par l’équipe Eclesify avant d’apparaître aux fidèles (une vérification simple du lien, généralement dans la journée). Vous pouvez déjà le programmer ou le passer en direct.'}
              </Text>
            </Alert>
          )}
          <Accordion variant="contained" radius="md">
            <Accordion.Item value="help">
              <Accordion.Control icon={<IconHelpCircle size={18} />}>
                <Text size="sm">Où trouver le lien de mon live ?</Text>
              </Accordion.Control>
              <Accordion.Panel>
                <Stack gap="sm">
                  {(Object.keys(liveLinkHelp) as LivePlatform[]).map((p) => (
                    <Group key={p} gap="sm" wrap="nowrap" align="flex-start">
                      <PlatformIcon platform={p} size={24} />
                      <Text size="sm">
                        <Text span fw={600}>
                          {livePlatforms[p].label} :
                        </Text>{' '}
                        {liveLinkHelp[p]}
                      </Text>
                    </Group>
                  ))}
                </Stack>
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>

          <TextInput label="Titre" placeholder="Ex : Culte du dimanche" maxLength={200} {...form.getInputProps('title')} />
          <Textarea label="Description (facultatif)" minRows={2} autosize maxRows={6} maxLength={2000} {...form.getInputProps('description')} />
          {selectData.length > 1 && (
            <Select label="Branche" description="Les abonnés de cette branche verront le live." data={selectData} allowDeselect={false} {...form.getInputProps('branch')} />
          )}

          {!existing && (
            <Stack gap="xs">
              <Text size="sm" fw={500}>
                Quand ?
              </Text>
              <SegmentedControl
                fullWidth
                data={[
                  {
                    value: 'now',
                    label: (
                      <Group gap={6} justify="center" wrap="nowrap">
                        <IconBroadcast size={16} /> Maintenant
                      </Group>
                    ),
                  },
                  {
                    value: 'later',
                    label: (
                      <Group gap={6} justify="center" wrap="nowrap">
                        <IconCalendarClock size={16} /> Programmer
                      </Group>
                    ),
                  },
                ]}
                {...form.getInputProps('when')}
              />
              {form.values.when === 'now' && (
                <Text size="xs" c="dimmed">
                  Le live apparaîtra tout de suite « En direct » dans l’application. Pensez à le terminer à la fin de la diffusion.
                </Text>
              )}
            </Stack>
          )}
          {needsSchedule(form.values) && (
            <Paper radius="lg" p="md" bg="var(--app-surface-muted)">
              {existing && (
                <Text size="sm" fw={500} mb="xs">
                  Date et heure prévues
                </Text>
              )}
              <Group grow align="flex-start" wrap="wrap">
                <TextInput type="date" label="Jour" min={dayjs().tz(tz).format('YYYY-MM-DD')} {...form.getInputProps('date')} />
                <TextInput type="time" label={`Heure (${tzCity(tz)})`} {...form.getInputProps('time')} />
              </Group>
              <Text size="xs" c="dimmed" mt="xs">
                Le live passera en direct tout seul à cette heure-là, puis se terminera automatiquement 6 heures après.
              </Text>
            </Paper>
          )}

          {detected && !typing && (
            <Stack gap={6}>
              <Text size="sm" fw={500}>
                Aperçu
              </Text>
              <LivePreview platform={detected.platform} url={detected.url} embedUrl={detected.embedUrl} title={form.values.title} />
              {detected.embedUrl && (
                <Text size="xs" c="dimmed">
                  Si le live n’a pas encore commencé, le lecteur peut afficher un message d’attente : c’est normal.
                </Text>
              )}
            </Stack>
          )}

          <Group justify="flex-end" gap="sm">
            <Button variant="default" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" loading={save.isPending} disabled={submitBlocked}>
              {existing ? 'Enregistrer' : form.values.when === 'later' ? 'Programmer le live' : 'Publier le live'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
