const palette: Record<string, { bg: string; fg: string }> = {
  green: { bg: '#e3f5e8', fg: '#1d7a3a' },
  yellow: { bg: '#fff1dc', fg: '#a95a00' },
  orange: { bg: '#fff1dc', fg: '#a95a00' },
  red: { bg: '#fde8e8', fg: '#c62828' },
  blue: { bg: '#e6f1fd', fg: '#0062c4' },
  violet: { bg: '#efeafd', fg: '#5b3cc4' },
  gray: { bg: '#efeff4', fg: '#6e6e73' },
  dark: { bg: '#efeff4', fg: '#3a3a3c' },
};

/** Pastille de statut douce, à la manière d'Apple. */
export function StatusBadge({ value, dot = false }: { value: { label: string; color: string }; dot?: boolean }) {
  const c = palette[value.color] ?? palette.gray;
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
