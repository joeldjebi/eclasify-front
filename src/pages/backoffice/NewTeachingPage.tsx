import { Anchor, Text, Title } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useOrg } from '@/layouts/OrgContext';
import { DraftResumeBanner } from './series-batch/DraftResumeBanner';
import { ModeChoice, type NewMode } from './series-batch/ModeChoice';
import { SeriesBatchWizard } from './series-batch/SeriesBatchWizard';
import { TeachingEditPage } from './TeachingEditPage';

/**
 * « Nouvel enseignement » : d'abord un choix clair en grandes cartes, « Une prédication »
 * (parcours habituel) ou « Une série / un podcast » (plusieurs épisodes en une fois).
 * Le choix est gardé dans l'adresse (?mode=predication | serie) ; ?serie=… reprend un brouillon.
 */
export function NewTeachingPage() {
  const { org } = useOrg();
  const [params, setParams] = useSearchParams();
  const raw = params.get('mode');
  const mode: NewMode | null = raw === 'serie' ? 'series' : raw === 'predication' ? 'single' : null;
  const resumeId = params.get('serie');
  const base = `/o/${org.id}`;
  // L'assistant n'est recréé que pour reprendre un autre brouillon (pas quand l'adresse se met à jour)
  const [wizardKey, setWizardKey] = useState(() => resumeId ?? 'nouveau');

  const choose = (m: NewMode) => {
    setParams(
      (p) => {
        const next = new URLSearchParams();
        const branch = p.get('branch');
        if (branch) next.set('branch', branch);
        next.set('mode', m === 'series' ? 'serie' : 'predication');
        return next;
      },
      { replace: Boolean(mode) },
    );
  };

  return (
    <div style={{ maxWidth: mode === 'single' ? 920 : 1180 }}>
      <Anchor component={Link} to={`${base}/teachings`} size="md" mb="sm" display="inline-flex" style={{ alignItems: 'center', gap: 6 }}>
        <IconArrowLeft size={16} /> Tous les enseignements
      </Anchor>
      <Title order={1}>Nouvel enseignement</Title>
      <Text c="dimmed" mt={4} mb="lg">
        {mode ? 'Vous pouvez changer de choix ici à tout moment.' : 'Que voulez-vous publier aujourd’hui ?'}
      </Text>

      {!(mode === 'series' && resumeId) && (
        <DraftResumeBanner
          orgId={org.id}
          title={mode === 'series' ? 'Vous avez déjà un envoi de série en cours' : 'Vous avez un envoi de série en cours'}
          onResume={(seriesId) => {
            setParams({ mode: 'serie', serie: seriesId });
            setWizardKey(seriesId);
          }}
        />
      )}

      <ModeChoice value={mode} onChange={choose} compact={Boolean(mode)} />

      {mode === 'single' && <TeachingEditPage embedded />}
      {mode === 'series' && <SeriesBatchWizard key={wizardKey} resumeSeriesId={resumeId} />}
    </div>
  );
}
