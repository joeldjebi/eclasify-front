import { createElement } from 'react';
import { notifications } from '@mantine/notifications';
import { IconInfoCircle } from '@tabler/icons-react';
import { friendlyError, technicalDetails } from '@/api/errors';
import { t } from '@/i18n';

export const notifySuccess = (message: string) =>
  notifications.show({ color: 'green', message });

/**
 * Signale qu'une action n'a pas abouti, avec un message rassurant (jamais technique, jamais
 * rouge). En développement seulement, une ligne « Détails » aide au diagnostic.
 */
export const notifyError = (error: unknown) => {
  const details = technicalDetails(error);
  if (error) console.warn('[Eclesify]', error);
  notifications.show({
    color: 'orange',
    icon: createElement(IconInfoCircle, { size: 18 }),
    message: details
      ? createElement(
          'span',
          null,
          friendlyError(error),
          createElement('small', { style: { display: 'block', opacity: 0.6, marginTop: 4 } }, t('common.details', { details })),
        )
      : friendlyError(error),
    autoClose: 6000,
  });
};

/** Message d'information neutre (ex : action déjà faite, rien à changer). */
export const notifyInfo = (message: string) =>
  notifications.show({ color: 'blue', icon: createElement(IconInfoCircle, { size: 18 }), message });
