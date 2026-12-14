/** Couleur sémantique Mantine → jeton de pastille (voir styles.css, clair et sombre). */
const tone: Record<string, string> = {
  green: 'green',
  teal: 'teal',
  yellow: 'amber',
  orange: 'amber',
  red: 'red',
  blue: 'blue',
  violet: 'blue',
  gray: 'gray',
  dark: 'dark',
};

/** Pastille de statut douce (ton sémantique : succès, attente, info, neutre). */
export function StatusBadge({ value, dot = false }: { value: { label: string; color: string }; dot?: boolean }) {
  const t = tone[value.color] ?? 'gray';
  const c = { bg: `var(--status-${t}-bg)`, fg: `var(--status-${t}-fg)` };
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '3px 10px',
        borderRadius: 999,
        fontSize: 12.5,
        fontWeight: 500,
        lineHeight: 1.4,
        whiteSpace: 'nowrap',
        backgroundColor: c.bg,
        color: c.fg,
      }}
    >
      {dot && <span style={{ width: 6, height: 6, borderRadius: 999, backgroundColor: c.fg }} />}
      {value.label}
    </span>
  );
}
