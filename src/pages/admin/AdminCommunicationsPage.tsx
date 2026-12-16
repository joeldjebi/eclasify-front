import { Tabs } from '@mantine/core';
import { useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { ComposeTab } from './communications/ComposeTab';
import { HistoryTab } from './communications/HistoryTab';

/** Communications : e-mails d'information aux administrateurs des ministères. */
export function AdminCommunicationsPage() {
  const [tab, setTab] = useState<string | null>('compose');
  return (
    <>
      <PageHeader
        title="Communications"
        description="Écrivez aux administrateurs des ministères : nouveautés, maintenance, rappels. Les e-mails partent depuis l’adresse no-reply d’Eclesify."
      />
      <Tabs value={tab} onChange={setTab} keepMounted={false}>
        <Tabs.List mb="lg">
          <Tabs.Tab value="compose">Nouveau message</Tabs.Tab>
          <Tabs.Tab value="history">Historique</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="compose">
          <ComposeTab onSent={() => setTab('history')} />
        </Tabs.Panel>
        <Tabs.Panel value="history">
          <HistoryTab onCompose={() => setTab('compose')} />
        </Tabs.Panel>
      </Tabs>
    </>
  );
}
