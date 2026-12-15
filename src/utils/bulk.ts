import { friendlyError } from '@/api/errors';
import { notifications } from '@mantine/notifications';
import { t } from '@/i18n';

/**
 * Applique une action à plusieurs éléments (une requête par élément, 4 à la fois)
 * puis affiche un bilan : « 3 enseignements archivés, 1 échec : motif ».
 */
export async function runBulk<T>(
  items: T[],
  action: (item: T) => Promise<unknown>,
  labels: { done: (n: number) => string; label: (item: T) => string },
) {
  const failures: string[] = [];
  let done = 0;
  for (let i = 0; i < items.length; i += 4) {
    const chunk = items.slice(i, i + 4);
    const results = await Promise.allSettled(chunk.map(action));
    results.forEach((r, j) => {
      if (r.status === 'fulfilled') done += 1;
      else failures.push(t('bulk.failureLine', { label: labels.label(chunk[j]), reason: friendlyError(r.reason) }));
    });
  }
  if (done > 0) notifications.show({ color: 'green', message: labels.done(done) });
  if (failures.length > 0) {
    notifications.show({
      color: 'orange',
      title: t('bulk.failures', { count: failures.length }),
      message: failures.slice(0, 3).join(' · ') + (failures.length > 3 ? '…' : ''),
      autoClose: 10_000,
    });
  }
  return { done, failures };
}
