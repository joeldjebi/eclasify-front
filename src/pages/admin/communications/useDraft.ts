import { useEffect, useRef, useState } from 'react';
import type { Audience } from '@/api/communications';

const KEY = 'eclesify.communications.draft';

export interface Draft {
  subject: string;
  body: string;
  replyTo: string;
  audience: Audience;
}

export const EMPTY_DRAFT: Draft = { subject: '', body: '', replyTo: '', audience: { mode: 'all' } };

export function loadDraft(): Draft {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY_DRAFT;
    const d = JSON.parse(raw) as Partial<Draft>;
    return {
      subject: typeof d.subject === 'string' ? d.subject : '',
      body: typeof d.body === 'string' ? d.body : '',
      replyTo: typeof d.replyTo === 'string' ? d.replyTo : '',
      audience: d.audience && typeof d.audience === 'object' && 'mode' in d.audience ? d.audience : EMPTY_DRAFT.audience,
    };
  } catch {
    return EMPTY_DRAFT;
  }
}

export const clearDraft = () => localStorage.removeItem(KEY);

/** Garde le brouillon dans le navigateur (rechargement, onglet fermé par erreur). */
export function useDraftSaver(draft: Draft) {
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      const empty = !draft.subject && !draft.body && !draft.replyTo;
      try {
        if (empty && draft.audience.mode === 'all') localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, JSON.stringify(draft));
        setSavedAt(empty ? null : Date.now());
      } catch {
        // stockage plein ou refusé : le brouillon reste simplement en mémoire
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [draft]);
  return savedAt;
}
