import { Card, Group, Stack, Switch, Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import { notifyError, notifySuccess } from '@/utils/notify';

/** Super Admin : « Autoriser les lives sans validation » pour un ministère (action auditée). */
export function LiveTrustSwitch({ orgId }: { orgId: string }) {
  const queryClient = useQueryClient();
  const org = useQuery({
    queryKey: ['admin', 'organizations', orgId],
    queryFn: () => api.get<{ id: string; name: string; liveTrusted?: boolean }>(`/admin/organizations/${orgId}`),
  });
  const trusted = Boolean(org.data?.liveTrusted);

  const toggle = useMutation({
    mutationFn: (liveTrusted: boolean) =>
      api.patch<{ liveTrusted: boolean; approvedPending?: number }>(`/admin/organizations/${orgId}/live-trust`, { liveTrusted }),
    onSuccess: async (res) => {
      const pending = res.approvedPending ?? 0;
      notifySuccess(
        res.liveTrusted
          ? `Ministère autorisé : ses prochains lives seront publiés sans validation.${
              pending ? ` ${pending} live${pending > 1 ? 's' : ''} en attente ${pending > 1 ? 'ont été validés' : 'a été validé'} et publié${pending > 1 ? 's' : ''}.` : ''
            }`
          : 'Les prochains lives de ce ministère seront relus avant publication.',
      );
      await queryClient.invalidateQueries({ queryKey: ['admin', 'organizations', orgId] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'lives'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
    },
    onError: notifyError,
  });

  const confirm = (next: boolean) =>
    modals.openConfirmModal({
      title: next ? 'Autoriser les lives sans validation ?' : 'Relire de nouveau les lives ?',
      children: (
        <Text size="sm">
          {next
            ? `Les prochains lives de ${org.data?.name ?? 'ce ministère'} apparaîtront aux fidèles dès leur création. Ses lives encore en attente seront validés et publiés tout de suite.`
            : 'Chaque nouveau live, ou changement de lien, devra être validé par l’équipe Eclesify avant d’être visible.'}
        </Text>
      ),
      labels: { confirm: next ? 'Autoriser' : 'Activer la relecture', cancel: 'Annuler' },
      onConfirm: () => toggle.mutate(next),
    });

  return (
    <Card radius="lg" withBorder mb="md" padding="md">
      <Group justify="space-between" wrap="nowrap" gap="md">
        <Stack gap={2}>
          <Text fw={600} size="sm">
            Autoriser les lives sans validation
          </Text>
          <Text size="xs" c="dimmed">
            {trusted
              ? 'Ministère de confiance : ses lives sont visibles dès leur création.'
              : 'Chaque live (et chaque nouveau lien) est relu par l’équipe Eclesify avant d’être visible.'}
          </Text>
        </Stack>
        <Switch
          aria-label="Autoriser les lives sans validation"
          checked={trusted}
          disabled={!org.data || toggle.isPending}
          onChange={(e) => confirm(e.currentTarget.checked)}
          size="md"
          color="teal"
        />
      </Group>
    </Card>
  );
}
