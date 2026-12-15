import { Accordion, Alert, Anchor, Box, Button, Card, Grid, Group, Modal, Stack, Text, Textarea, ThemeIcon, Title } from '@mantine/core';
import { modals } from '@mantine/modals';
import {
  IconArchive,
  IconArrowLeft,
  IconCalendarClock,
  IconCheck,
  IconDeviceFloppy,
  IconFileMusic,
  IconForms,
  IconListDetails,
  IconSend,
  IconX,
  type Icon,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { api, type UploadProgress } from '@/api/client';
import type { LibraryMedia, Media, Series, Teaching } from '@/api/types';
import { useAuth } from '@/auth/AuthContext';
import { ErrorState } from '@/components/LoadingState';
import { StatusBadge } from '@/components/StatusBadge';
import { ImpactCard } from '@/components/testimonies/ImpactCard';
import { useOrg } from '@/layouts/OrgContext';
import { formatDateTime, formatDuration, fullName } from '@/utils/format';
import { teachingDisplayStatus } from '@/utils/labels';
import { languageLabel } from '@/utils/languages';
import { notifyError, notifySuccess } from '@/utils/notify';
import { AppPreview } from './teaching-editor/AppPreview';
import editorClasses from './teaching-editor/editor.module.css';
import { PublishPanel } from './teaching-editor/PublishPanel';
import { CommentsCard, SaveIndicator, StatsCard } from './teaching-editor/sections';
import { statusSentence } from './teaching-editor/status';
import { useTeachingEditor } from './teaching-editor/useTeachingEditor';
import { FileSection, type LocalFile } from './teaching-form/FileSection';
import formClasses from './teaching-form/form.module.css';
import { FormSkeleton } from './teaching-form/FormSkeleton';
import { InfoFields } from './teaching-form/InfoFields';
import { kindToSeriesType, kindWords, seriesTypeToKind, todayIn, type TeachingKind } from './teaching-form/kinds';
import { EMPTY_NEW_SERIES, type NewSeriesDraft } from './teaching-form/newSeries';
import { SeriesPicker } from './teaching-form/SeriesPicker';
import { TypeChoice } from './teaching-form/TypeChoice';
import { useMedia, useTeachingData } from './teaching-form/useTeachingData';

const ALL_SECTIONS = ['type', 'file', 'info', 'publication'];

/**
 * Fiche d'un enseignement existant : mêmes composants que l'assistant de création, rangés en
 * sections repliables (Type et série, Fichier, Informations, Publication), aperçu et statistiques
 * à droite, barre d'actions toujours visible. Les brouillons s'enregistrent automatiquement.
 */
export function TeachingEditPage() {
  const { org } = useOrg();
  const { user } = useAuth();
  const { teachingId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const base = `/o/${org.id}`;
  const tz = org.country.timezone;

  const teaching = useQuery({ queryKey: ['teachings', teachingId], queryFn: () => api.get<Teaching>(`/teachings/${teachingId}`) });
  const t = teaching.data;
  const branchId = t?.branchId ?? null;
  const data = useTeachingData(branchId, t);
  const seriesList = data.series.data ?? [];

  const [local, setLocal] = useState<LocalFile | null>(null);
  const [upload, setUpload] = useState<{ percent: number; fileName: string } | null>(null);
  const [kind, setKind] = useState<TeachingKind | null>(null);
  const [newSeries, setNewSeries] = useState<NewSeriesDraft>(EMPTY_NEW_SERIES);
  const [sections, setSections] = useState<string[]>(ALL_SECTIONS);
  const [publishOpen, setPublishOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  const editor = useTeachingEditor({ teaching: t, branchId, uploading: Boolean(upload) });
  const { form } = editor;
  const v = form.values;
  const media = useMedia(v.mediaId);

  // Type affiché d'après la série de l'enseignement (une fois chargé)
  const kindFor = useRef<string | null>(null);
  useEffect(() => {
    if (t && kindFor.current !== t.id) {
      kindFor.current = t.id;
      setKind(seriesTypeToKind(t.series?.type));
    }
  }, [t]);
  useEffect(() => () => (local ? URL.revokeObjectURL(local.url) : undefined), [local]);

  const action = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown; success: string }) => api.post<Teaching>(`/teachings/${t?.id}/${path}`, body ?? {}),
    onSuccess: async (updated, vars) => {
      notifySuccess(updated.status === 'PENDING_APPROVAL' && vars.path === 'publish' ? 'Envoyé à votre responsable pour validation.' : vars.success);
      setPublishOpen(false);
      setRejectOpen(false);
      queryClient.setQueryData(['teachings', updated.id], (old: Teaching | undefined) => (old ? { ...old, ...updated } : updated));
      await queryClient.invalidateQueries({ queryKey: ['organizations'] });
      await queryClient.invalidateQueries({ queryKey: ['teachings', updated.id] });
    },
    onError: notifyError,
  });

  // Ancien lien de reprise d'un brouillon (?etape=…) : l'assistant « Nouvel enseignement »
  const legacyStep = params.get('etape');
  if (t && t.status === 'DRAFT' && legacyStep !== null) {
    // Anciennes étapes : message, informations, image, vérifier → fichier, informations, informations, vérifier
    const mapped = [1, 2, 2, 4][Number(legacyStep)] ?? 2;
    return <Navigate to={`${base}/teachings/new?brouillon=${t.id}&etape=${mapped}`} replace />;
  }
  if (teaching.error) return <ErrorState error={teaching.error} />;
  if (!t || !branchId) return <FormSkeleton steps={0} />;

  const canPublish = t.status === 'DRAFT' || t.status === 'ARCHIVED';
  const canReview = t.status === 'PENDING_APPROVAL' && org.isOrgAdmin;
  const archived = t.status === 'ARCHIVED';
  const sentence = statusSentence(t);
  const needsApproval = org.requireContentApproval && !org.isOrgAdmin;
  const isEpisode = kind === 'series' || kind === 'podcast';
  const w = kindWords(kind ?? 'series');
  const selectedSeries = seriesList.find((s) => s.id === v.seriesId) ?? null;
  const preacherLabel = (data.preacherOptions.find((o) => o.value === (v.preacherId ?? user?.id))?.label ?? fullName(t.preacher)).replace(' (moi)', '');
  const themeNames = [...(data.themes.data ?? []), ...data.extraThemes].filter((th) => v.themeIds.includes(th.id)).map((th) => th.name);

  const blockers = [
    ...(org.verificationStatus !== 'VERIFIED' ? ['Votre ministère doit d’abord être vérifié par l’équipe Eclesify.'] : []),
    ...(upload ? [`Le fichier est encore en cours d’envoi (${upload.percent} %).`] : []),
    ...(!v.mediaId && !upload ? ['Ajoutez l’audio ou la vidéo du message (section « Fichier »).'] : []),
    ...(media.data && (media.data.status === 'PROCESSING' || media.data.status === 'UPLOADED')
      ? ['Le fichier est encore en préparation : patientez quelques minutes, le bouton s’activera tout seul.']
      : []),
    ...(media.data?.status === 'FAILED' ? ['Le fichier n’a pas pu être lu : envoyez-en un autre.'] : []),
    ...(v.title.trim().length < 2 ? ['Donnez un titre au message.'] : []),
    ...(isEpisode && !v.seriesId ? [`Choisissez ${w.the} (section « Type de message »), ou choisissez « Un message seul ».`] : []),
  ];

  /** Enregistre puis publie (ou programme). */
  const publish = async (scheduledAt?: string) => {
    const saved = await editor.save();
    if (!saved) return;
    action.mutate({ path: 'publish', body: scheduledAt ? { scheduledAt } : {}, success: scheduledAt ? 'Publication programmée.' : 'Votre message est publié : il est visible dans l’application.' });
  };

  const chooseKind = (k: TeachingKind) => {
    setKind(k);
    if (k === 'single') {
      form.setFieldValue('seriesId', null);
      form.setFieldValue('episodeNumber', '');
      setNewSeries(EMPTY_NEW_SERIES);
    } else if (selectedSeries && selectedSeries.type !== kindToSeriesType(k)) {
      form.setFieldValue('seriesId', null);
      form.setFieldValue('episodeNumber', '');
    }
  };
  const selectSeries = (s: Series | null) => form.setFieldValue('seriesId', s?.id ?? null);
  const onProgress = (p: UploadProgress | null, name: string | null) => setUpload(p && name ? { percent: p.percent, fileName: name } : null);
  const onLocalFile = (file: File) => setLocal({ name: file.name, url: URL.createObjectURL(file), kind: file.type.startsWith('video/') ? 'VIDEO' : 'AUDIO' });
  const onUploaded = (m: Media) => form.setFieldValue('mediaId', m.id);
  const onPickLibrary = (m: LibraryMedia) => {
    setLocal(null);
    form.setFieldValue('mediaId', m.id);
    void queryClient.invalidateQueries({ queryKey: ['media', m.id] });
  };

  // ── Résumés des sections repliées ──
  const kindText =
    kind === 'single' || !kind
      ? 'Un message seul'
      : selectedSeries
        ? `${w.Label} « ${selectedSeries.title} »${v.episodeNumber ? ` · épisode ${v.episodeNumber}` : ''}`
        : `${w.Label} à choisir`;
  const fileText = upload
    ? `Envoi en cours : ${upload.percent} %`
    : media.data
      ? `${media.data.originalName ?? 'Fichier'}${media.data.durationSec ? ` · ${formatDuration(media.data.durationSec)}` : ''}`
      : 'Aucun fichier';
  const infoText = [v.title.trim() || 'Sans titre', preacherLabel, v.preachedOn ? dayjs(v.preachedOn).format('D MMM YYYY') : null, languageLabel(v.language)]
    .filter(Boolean)
    .join(' · ');

  const section = (value: string, SectionIcon: Icon, title: string, summary: string, content: ReactNode) => (
    <Accordion.Item value={value} className={formClasses.section}>
      <Accordion.Control
        icon={
          <ThemeIcon variant="light" radius="xl" size={36}>
            <SectionIcon size={20} />
          </ThemeIcon>
        }
      >
        <Text fw={700} size="lg">
          {title}
        </Text>
        <Text size="sm" c="dimmed" lineClamp={1}>
          {summary}
        </Text>
      </Accordion.Control>
      <Accordion.Panel>
        <Box px={{ base: 0, sm: 'xs' }} pb="xs">
          {content}
        </Box>
      </Accordion.Panel>
    </Accordion.Item>
  );

  const publicationPanel = (
    <Stack gap="md">
      <Group gap="sm">
        <StatusBadge value={teachingDisplayStatus(t)} dot />
        <Text c={`${sentence.color}.8`} fw={500} size="sm" style={{ flex: 1 }}>
          {sentence.text}
        </Text>
      </Group>
      {t.reviewNote && (
        <Alert color="orange" radius="lg" title="Message de votre responsable">
          {t.reviewNote}
        </Alert>
      )}
      {t.status === 'PENDING_APPROVAL' && !org.isOrgAdmin && (
        <Text size="sm" c="dimmed">
          {t.scheduledAt ? `Prévu pour le ${formatDateTime(t.scheduledAt)} après validation. ` : ''}Vous pouvez encore corriger le message en attendant.
        </Text>
      )}
      <Group gap="sm" wrap="wrap">
        {canPublish && (
          <Button size="md" leftSection={<IconSend size={18} />} onClick={() => setPublishOpen(true)}>
            {archived ? 'Republier' : needsApproval ? 'Envoyer pour validation' : 'Publier ou programmer'}
          </Button>
        )}
        {canReview && (
          <>
            <Button size="md" color="green" leftSection={<IconCheck size={18} />} loading={action.isPending} onClick={() => action.mutate({ path: 'approve', success: 'Message validé et publié.' })}>
              Valider
            </Button>
            <Button size="md" color="orange" variant="light" leftSection={<IconX size={18} />} onClick={() => setRejectOpen(true)}>
              Renvoyer pour correction
            </Button>
          </>
        )}
        {!archived && (
          <Button
            size="md"
            variant="subtle"
            color="gray"
            leftSection={<IconArchive size={18} />}
            onClick={() =>
              modals.openConfirmModal({
                title: 'Archiver ce message ?',
                children: <Text size="sm">Il disparaîtra de l’application. Vous pourrez le republier plus tard.</Text>,
                labels: { confirm: 'Archiver', cancel: 'Annuler' },
                confirmProps: { color: 'orange' },
                onConfirm: () => action.mutate({ path: 'archive', success: 'Message archivé : il n’apparaît plus dans l’application.' }),
              })
            }
          >
            Archiver
          </Button>
        )}
      </Group>
    </Stack>
  );

  return (
    <div className={`${editorClasses.editor} ${formClasses.form}`}>
      <Anchor component={Link} to={`${base}/teachings`} size="md" mb="sm" display="inline-flex" style={{ alignItems: 'center', gap: 6 }}>
        <IconArrowLeft size={16} /> Tous les enseignements
      </Anchor>
      <Stack gap={6} mb="lg">
        <Group gap="sm" wrap="wrap">
          <Title order={1}>{t.title}</Title>
          <StatusBadge value={teachingDisplayStatus(t)} dot />
        </Group>
        <Text size="sm" c="dimmed">
          {kindText} · Branche : {t.branch.name}
        </Text>
      </Stack>

      {archived && (
        <Alert color="gray" mb="lg" radius="lg">
          Un message archivé ne peut pas être modifié. Republiez-le d’abord (section « Publication »).
        </Alert>
      )}

      <Grid gap="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <fieldset disabled={archived} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
            <Group justify="flex-end" mb="xs">
              <Button variant="subtle" size="xs" onClick={() => setSections(sections.length ? [] : ALL_SECTIONS)}>
                {sections.length ? 'Tout replier' : 'Tout déplier'}
              </Button>
            </Group>
            <Accordion multiple value={sections} onChange={setSections} variant="unstyled" chevronPosition="right">
              {section(
                'type',
                IconListDetails,
                'Type de message',
                kindText,
                <Stack gap="lg">
                  <TypeChoice value={kind} onChange={chooseKind} compact />
                  {isEpisode && kind && (
                    <SeriesPicker
                      kind={kind}
                      branchId={branchId}
                      seriesList={seriesList}
                      loading={data.series.isLoading}
                      isManager={data.isManager}
                      seriesId={v.seriesId}
                      episodeNumber={v.episodeNumber}
                      onSelect={selectSeries}
                      onEpisodeChange={(n) => form.setFieldValue('episodeNumber', n)}
                      newSeries={newSeries}
                      onNewSeriesChange={setNewSeries}
                      currentTeachingId={t.seriesId === v.seriesId ? t.id : undefined}
                    />
                  )}
                  {t.series && kind === 'single' && (
                    <Text size="sm" c="dimmed">
                      Ce message sera retiré de « {t.series.title} » à l’enregistrement. Les autres épisodes ne changent pas.
                    </Text>
                  )}
                </Stack>,
              )}
              {section(
                'file',
                IconFileMusic,
                'Fichier',
                fileText,
                <FileSection
                  orgId={org.id}
                  branchId={branchId}
                  mediaId={v.mediaId}
                  media={media.data}
                  local={local}
                  title={v.title}
                  onLocalFile={onLocalFile}
                  onProgress={onProgress}
                  onUploaded={onUploaded}
                  onPickLibrary={onPickLibrary}
                />,
              )}
              {section(
                'info',
                IconForms,
                'Informations',
                infoText,
                <InfoFields
                  form={form}
                  episode={false}
                  branchId={branchId}
                  teaching={t}
                  themes={data.themes.data ?? []}
                  extraThemes={data.extraThemes}
                  isManager={data.isManager}
                  preacherOptions={data.preacherOptions}
                  today={todayIn(tz)}
                />,
              )}
              {section('publication', IconCalendarClock, 'Publication', sentence.text, publicationPanel)}
            </Accordion>
          </fieldset>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Stack gap="lg">
            <Card radius="xl">
              <Title order={4} mb="sm">
                Aperçu dans l’application
              </Title>
              <AppPreview
                seed={t.id}
                title={v.title}
                preacherName={preacherLabel}
                preacherTitle={t.preacher.preacherTitle}
                orgName={org.acronym ?? org.name}
                coverUrl={v.coverId === t.coverId ? t.coverUrl : null}
                fallbackUrl={org.logoUrl}
                durationSec={media.data?.durationSec}
                kind={media.data?.kind === 'VIDEO' ? 'VIDEO' : media.data ? 'AUDIO' : null}
                seriesTitle={selectedSeries?.title}
                episodeNumber={v.episodeNumber}
                themes={themeNames}
              />
            </Card>
            <StatsCard teaching={t} orgId={org.id} />
            {t.status === 'PUBLISHED' && <ImpactCard teachingId={t.id} orgId={org.id} />}
            <CommentsCard teaching={t} orgId={org.id} />
          </Stack>
        </Grid.Col>
      </Grid>

      {/* Barre d'actions toujours visible */}
      <Group justify="space-between" className={editorClasses.stickyBar} wrap="wrap" gap="sm">
        <SaveIndicator state={editor.saveState} savedAt={editor.savedAt} dirty={editor.dirty} autosave={editor.canAutosave} />
        <Group gap="sm" wrap="wrap" justify="flex-end" style={{ flex: 1 }}>
          {!archived && !editor.canAutosave && (
            <Button size="md" variant={editor.dirty ? 'filled' : 'default'} leftSection={<IconDeviceFloppy size={18} />} loading={editor.saving} disabled={!editor.dirty} onClick={() => void editor.save()}>
              Enregistrer
            </Button>
          )}
          {canPublish && (
            <Button size="md" variant={editor.canAutosave || !editor.dirty ? 'filled' : 'light'} leftSection={<IconSend size={18} />} onClick={() => setPublishOpen(true)}>
              {archived ? 'Republier' : needsApproval ? 'Envoyer pour validation' : 'Publier'}
            </Button>
          )}
          {t.status === 'DRAFT' && (
            <Button size="md" variant="subtle" onClick={() => navigate(`${base}/teachings/new?brouillon=${t.id}&etape=4`)}>
              Ouvrir l’assistant
            </Button>
          )}
        </Group>
      </Group>

      <Modal opened={publishOpen} onClose={() => setPublishOpen(false)} title={<Text fw={700}>Publier « {v.title.trim() || t.title} »</Text>} size="lg">
        <PublishPanel blockers={blockers} needsApproval={needsApproval} tz={tz} loading={editor.saving || action.isPending} onPublish={(at) => void publish(at)} />
      </Modal>
      <RejectModal
        opened={rejectOpen}
        onClose={() => setRejectOpen(false)}
        loading={action.isPending}
        onReject={(note) => action.mutate({ path: 'reject', body: { note }, success: 'Message renvoyé au prédicateur avec votre commentaire.' })}
      />
    </div>
  );
}

function RejectModal({ opened, onClose, onReject, loading }: { opened: boolean; onClose: () => void; onReject: (note: string) => void; loading: boolean }) {
  const [note, setNote] = useState('');
  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>Renvoyer ce message pour correction</Text>}>
      <Stack>
        <Textarea
          label="Expliquez au prédicateur ce qu’il faut changer"
          placeholder="Ex. : le son est coupé au début, merci de renvoyer le fichier."
          minRows={3}
          size="md"
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
          error={note && note.trim().length < 3 ? 'Écrivez au moins quelques mots.' : null}
        />
        <Button size="md" color="orange" loading={loading} disabled={note.trim().length < 3} onClick={() => onReject(note.trim())}>
          Renvoyer en brouillon
        </Button>
      </Stack>
    </Modal>
  );
}
