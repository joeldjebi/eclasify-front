import { Box, Group, SegmentedControl, Stack, Text } from "@mantine/core";
import { useState } from "react";
import { sample } from "./constants";

/** Aperçu visuel de la notification, façon iOS ou Android (valeurs d'exemple pour {prenom} / {nom}). */
export function PushPreview({
  title,
  body,
  imageUrl,
}: {
  title: string;
  body: string;
  imageUrl: string;
}) {
  const [os, setOs] = useState<"ios" | "android">("ios");
  const t = sample(title.trim()) || "Titre de la notification";
  const b = sample(body.trim()) || "Le texte de votre message apparaîtra ici.";
  const ios = os === "ios";
  return (
    <Stack gap="sm">
      <SegmentedControl
        size="xs"
        value={os}
        onChange={(v) => setOs(v as "ios" | "android")}
        aria-label="Plateforme de l’aperçu"
        data={[
          { value: "ios", label: "iOS" },
          { value: "android", label: "Android" },
        ]}
      />
      <Box
        p="lg"
        style={{
          borderRadius: 16,
          background: ios
            ? "linear-gradient(160deg,#5b7db1,#2d3e63)"
            : "#1f2328",
        }}
      >
        <Box
          role="img"
          aria-label={`Aperçu de la notification : ${t}. ${b}`}
          p="sm"
          style={{
            background: ios ? "rgba(255,255,255,0.86)" : "#2f353b",
            color: ios ? "#111" : "#f1f3f4",
            borderRadius: ios ? 20 : 14,
            backdropFilter: ios ? "blur(16px)" : undefined,
          }}
        >
          <Group gap="xs" wrap="nowrap" align="flex-start">
            <Box
              style={{
                width: 36,
                height: 36,
                borderRadius: ios ? 9 : 18,
                background: "#2563eb",
                color: "#fff",
                display: "grid",
                placeItems: "center",
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              E
            </Box>
            <Box style={{ minWidth: 0, flex: 1 }}>
              <Group justify="space-between" wrap="nowrap">
                <Text
                  size="xs"
                  fw={600}
                  tt={ios ? "uppercase" : undefined}
                  style={{ opacity: 0.7 }}
                >
                  Eclesify
                </Text>
                <Text size="xs" style={{ opacity: 0.6 }}>
                  maintenant
                </Text>
              </Group>
              <Text size="sm" fw={600} lineClamp={1}>
                {t}
              </Text>
              <Text
                size="sm"
                lineClamp={ios ? 4 : 3}
                style={{ whiteSpace: "pre-wrap" }}
              >
                {b}
              </Text>
            </Box>
          </Group>
          {imageUrl.trim() && /^https:\/\//i.test(imageUrl.trim()) && (
            <img
              src={imageUrl.trim()}
              alt=""
              style={{
                width: "100%",
                maxHeight: 150,
                objectFit: "cover",
                borderRadius: 10,
                marginTop: 8,
              }}
              onError={(e) => (e.currentTarget.style.display = "none")}
            />
          )}
        </Box>
      </Box>
      <Text size="xs" c="dimmed">
        Aperçu indicatif : le rendu exact dépend de l’appareil. Exemple de
        personnalisation : Awa Koné.
      </Text>
    </Stack>
  );
}
