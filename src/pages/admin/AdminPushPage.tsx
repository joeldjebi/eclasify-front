import { Alert, Tabs } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useState } from "react";
import { usePushStatus } from "@/api/push";
import { PageHeader } from "@/components/PageHeader";
import { PushCompanionTab } from "./push/PushCompanionTab";
import { PushComposeTab } from "./push/PushComposeTab";
import { PushHistoryTab } from "./push/PushHistoryTab";

/** Notifications push : messages personnalisés envoyés aux fidèles sur leur téléphone. */
export function AdminPushPage() {
  const [tab, setTab] = useState<string | null>("compose");
  const status = usePushStatus();
  const available = status.data?.available ?? true;
  return (
    <>
      <PageHeader
        title="Notifications push"
        description="Envoyez une notification personnalisée aux fidèles : tous, un groupe ou quelques personnes. Immédiat ou programmé."
      />
      {status.data && !status.data.available && (
        <Alert
          color="orange"
          variant="light"
          icon={<IconAlertTriangle size={18} />}
          title="Notifications push indisponibles"
          mb="lg"
        >
          Les identifiants Firebase ne sont pas configurés sur le serveur : les
          envois sont désactivés (voir deploy/README.md).
        </Alert>
      )}
      {status.data?.available && status.data.driver === "log" && (
        <Alert color="blue" variant="light" mb="lg">
          Mode test : les notifications ne sont écrites que dans les journaux du
          serveur, aucun appareil n’est notifié.
        </Alert>
      )}
      <Tabs value={tab} onChange={setTab} keepMounted={false}>
        <Tabs.List mb="lg">
          <Tabs.Tab value="compose">Nouvelle notification</Tabs.Tab>
          <Tabs.Tab value="history">Historique</Tabs.Tab>
          <Tabs.Tab value="companion">Suggestions automatiques</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="compose">
          <PushComposeTab
            available={available}
            onSent={() => setTab("history")}
          />
        </Tabs.Panel>
        <Tabs.Panel value="history">
          <PushHistoryTab onCompose={() => setTab("compose")} />
        </Tabs.Panel>
        <Tabs.Panel value="companion">
          <PushCompanionTab />
        </Tabs.Panel>
      </Tabs>
    </>
  );
}
