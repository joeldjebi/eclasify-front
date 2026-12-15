import { Anchor, Text, Title } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useT } from '@/i18n';
import { useOrg } from '@/layouts/OrgContext';
import { DraftResumeBanner } from './series-batch/DraftResumeBanner';
import { SeriesBatchWizard } from './series-batch/SeriesBatchWizard';
import { TeachingWizard } from './teaching-form/TeachingWizard';

/**
 * « Nouvel enseignement » : un assistant en étapes dont la première question est
 * « Un message seul, un épisode d'une série ou un épisode d'un podcast ? ».
 * Adresse : ?brouillon=… reprend un message commencé ; ?mode=serie ouvre l'envoi de plusieurs
 * épisodes d'un coup (?serie=… reprend un envoi groupé).
 */
export function NewTeachingPage() {
  const { org } = useOrg();
  const { t } = useT();
  const [params, setParams] = useSearchParams();
  const isBatch = params.get('mode') === 'serie';
  const resumeSeries = params.get('serie');
  const resumeTeaching = params.get('brouillon');
  const base = `/o/${org.id}`;
  // Les assistants ne sont recréés que pour reprendre un autre brouillon (pas quand l'adresse se met à jour)
  const [batchKey, setBatchKey] = useState(() => resumeSeries ?? 'nouveau');
  const [teachingKey, setTeachingKey] = useState(() => resumeTeaching ?? 'nouveau');

  const withBranch = (next: Record<string, string>) => {
    const branch = params.get('branch');
    return branch ? { branch, ...next } : next;
  };

  return (
    <div style={{ maxWidth: 1180 }}>
      <Anchor component={Link} to={`${base}/teachings`} size="md" mb="sm" display="inline-flex" style={{ alignItems: 'center', gap: 6 }}>
        <IconArrowLeft size={16} /> {t('teachingForm.page.allTeachings')}
      </Anchor>
      <Title order={1}>{t('teachingForm.page.title')}</Title>
      <Text c="dimmed" mt={4} mb="lg">
        {isBatch ? (
          <>
            {t('teachingForm.page.batchIntro')}{' '}
            <Anchor
              component="button"
              type="button"
              onClick={() => {
                setTeachingKey(`nouveau-${Date.now()}`);
                setParams(withBranch({}));
              }}
            >
              {t('teachingForm.page.backToSingle')}
            </Anchor>
          </>
        ) : (
          t('teachingForm.page.intro')
        )}
      </Text>

      {!resumeTeaching && !(isBatch && resumeSeries) && (
        <DraftResumeBanner
          orgId={org.id}
          title={t('teachingForm.page.resumeTitle')}
          onResume={(seriesId) => {
            setParams({ mode: 'serie', serie: seriesId });
            setBatchKey(seriesId);
          }}
          onResumeTeaching={(id) => {
            setParams({ brouillon: id });
            setTeachingKey(id);
          }}
        />
      )}

      {isBatch ? (
        <SeriesBatchWizard key={batchKey} resumeSeriesId={resumeSeries} />
      ) : (
        <TeachingWizard
          key={teachingKey}
          resumeId={teachingKey.startsWith('nouveau') ? null : teachingKey}
          onBatch={() => {
            setBatchKey(`nouveau-${Date.now()}`);
            setParams(withBranch({ mode: 'serie' }));
          }}
        />
      )}
    </div>
  );
}
