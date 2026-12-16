import { ActionIcon, Box, Divider, Group, Kbd, Text, Textarea, Tooltip } from '@mantine/core';
import { IconBold, IconH2, IconItalic, IconLink, IconList, IconQuote } from '@tabler/icons-react';
import { type KeyboardEvent, useRef } from 'react';
import { BODY_MAX } from './constants';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = isMac ? '⌘' : 'Ctrl';

function ToolButton({ label, shortcut, icon: Icon, onClick }: { label: string; shortcut?: string; icon: typeof IconBold; onClick: () => void }) {
  return (
    <Tooltip label={shortcut ? `${label} (${MOD}+${shortcut})` : label} openDelay={300}>
      <ActionIcon variant="subtle" color="gray" size="lg" aria-label={label} onClick={onClick}>
        <Icon size={18} />
      </ActionIcon>
    </Tooltip>
  );
}

/** Zone de texte Markdown : barre d'outils, raccourcis clavier (gras, italique, lien) et compteur. */
export function MessageEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const restore = (start: number, end: number) =>
    requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(start, end);
    });

  const wrap = (before: string, after = before, placeholder = 'texte') => {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const selected = value.slice(s, e) || placeholder;
    onChange(value.slice(0, s) + before + selected + after + value.slice(e));
    restore(s + before.length, s + before.length + selected.length);
  };
  const linePrefix = (prefix: string) => {
    const el = ref.current;
    if (!el) return;
    const s = value.lastIndexOf('\n', el.selectionStart - 1) + 1;
    onChange(value.slice(0, s) + prefix + value.slice(s));
    restore(el.selectionStart + prefix.length, el.selectionEnd + prefix.length);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === 'b') wrap('**');
    else if (key === 'i') wrap('*');
    else if (key === 'k') wrap('[', '](https://)', 'texte du lien');
    else return;
    e.preventDefault();
  };

  const near = value.length > BODY_MAX * 0.9;
  return (
    <Box
      style={{
        border: '1px solid var(--mantine-color-default-border)',
        borderRadius: 'var(--mantine-radius-md)',
        background: 'var(--mantine-color-body)',
        overflow: 'hidden',
      }}
    >
      <Group gap={2} px={6} py={4} role="toolbar" aria-label="Mise en forme" style={{ background: 'var(--mantine-color-default-hover)' }}>
        <ToolButton label="Gras" shortcut="B" icon={IconBold} onClick={() => wrap('**')} />
        <ToolButton label="Italique" shortcut="I" icon={IconItalic} onClick={() => wrap('*')} />
        <Divider orientation="vertical" mx={4} />
        <ToolButton label="Titre" icon={IconH2} onClick={() => linePrefix('## ')} />
        <ToolButton label="Liste à puces" icon={IconList} onClick={() => linePrefix('- ')} />
        <ToolButton label="Citation" icon={IconQuote} onClick={() => linePrefix('> ')} />
        <ToolButton label="Lien" shortcut="K" icon={IconLink} onClick={() => wrap('[', '](https://)', 'texte du lien')} />
      </Group>
      <Textarea
        ref={ref}
        aria-label="Corps du message"
        placeholder="Écrivez votre message…"
        variant="unstyled"
        autosize
        minRows={14}
        maxRows={30}
        maxLength={BODY_MAX}
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
        onKeyDown={onKeyDown}
        styles={{ input: { padding: '14px 16px', fontSize: 15, lineHeight: 1.6 } }}
      />
      <Group justify="space-between" px="sm" py={6} gap="xs" style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}>
        <Text size="xs" c="dimmed">
          <Kbd size="xs">{MOD}</Kbd> + <Kbd size="xs">B</Kbd> gras · <Kbd size="xs">{MOD}</Kbd> + <Kbd size="xs">I</Kbd> italique · HTML non accepté
        </Text>
        <Text size="xs" c={near ? 'orange' : 'dimmed'} aria-live="polite">
          {value.length} / {BODY_MAX}
        </Text>
      </Group>
    </Box>
  );
}
