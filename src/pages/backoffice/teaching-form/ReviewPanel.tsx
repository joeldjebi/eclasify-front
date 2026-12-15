import { Alert, Anchor, Grid, List, Stack, Text } from '@mantine/core';
import { IconAlertTriangle, IconCircleCheck } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { useT } from '@/i18n';
import classes from './form.module.css';

/** Ce qui empêche encore l'envoi, avec un lien direct vers le champ à compléter. */
export interface FormBlocker {
  text: string;
  step?: number;
  /** id de l'élément à mettre au premier plan */
  field?: string;
}

export interface RecapRow {
  label: string;
  value: ReactNode;
  step: number;
  field?: string;
}

/** Étape « Vérifier et envoyer » : ce qui manque, puis un récapitulatif lisible avec écoute et aperçu. */
export function ReviewPanel({
  blockers,
  rows,
  player,
  preview,
  onGo,
}: {
  blockers: FormBlocker[];
  rows: RecapRow[];
  player: ReactNode;
  preview: ReactNode;
  onGo: (step: number, field?: string) => void;
}) {
  const { t } = useT();
  return (
    <Stack gap="lg">
      {blockers.length > 0 ? (
        <Alert color="orange" radius="lg" icon={<IconAlertTriangle size={20} />} title={t('teachingForm.review.blockersTitle')}>
          <List size="sm" spacing={6}>
            {blockers.map((b) => (
              <List.Item key={b.text}>
                {b.text}{' '}
                {b.step !== undefined && (
                  <Anchor component="button" type="button" size="sm" fw={600} onClick={() => onGo(b.step!, b.field)}>
                    {t('teachingForm.review.complete')}
                  </Anchor>
                )}
              </List.Item>
            ))}
          </List>
        </Alert>
      ) : (
        <Alert color="green" radius="lg" icon={<IconCircleCheck size={20} />}>
          {t('teachingForm.review.allReady')}
        </Alert>
      )}

      {player}

      <Grid gap="xl">
        <Grid.Col span={{ base: 12, lg: 7 }}>
          <div role="list" aria-label={t('teachingForm.review.recap')}>
            {rows.map((r) => (
              <div key={r.label} className={classes.recapRow} role="listitem">
                <Text size="sm" c="dimmed">
                  {r.label}
                </Text>
                <Text size="sm" fw={500} style={{ minWidth: 0, overflowWrap: 'anywhere' }} component="div">
                  {r.value}
                </Text>
                <Anchor component="button" type="button" size="sm" onClick={() => onGo(r.step, r.field)} aria-label={t('teachingForm.review.editRow', { label: r.label })}>
                  {t('common.edit')}
                </Anchor>
              </div>
            ))}
          </div>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 5 }}>
          <Text size="sm" fw={600} mb="xs">
            {t('teachingForm.review.inApp')}
          </Text>
          {preview}
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
