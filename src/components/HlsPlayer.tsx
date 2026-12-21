import { useEffect, useRef } from 'react';

/**
 * Lecteur HLS : natif si le navigateur sait (Safari), sinon hls.js chargé à la demande.
 * `onListened` reçoit le temps réellement écouté (lecture continue, sauts exclus), en secondes.
 */
export function HlsPlayer({
  src,
  video,
  onListened,
}: {
  src: string;
  video: boolean;
  onListened?: (seconds: number) => void;
}) {
  const ref = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const listened = useRef({ total: 0, last: null as number | null });
  const onListenedRef = useRef(onListened);
  useEffect(() => {
    onListenedRef.current = onListened;
  }, [onListened]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    listened.current = { total: 0, last: null };
    const tick = () => {
      const now = el.currentTime;
      const last = listened.current.last;
      // Seule une avance normale de lecture compte (pas un saut dans la barre)
      if (!el.paused && last !== null && now > last && now - last < 1.5) {
        listened.current.total += now - last;
        onListenedRef.current?.(listened.current.total);
      }
      listened.current.last = now;
    };
    const reset = () => {
      listened.current.last = el.currentTime;
    };
    el.addEventListener('timeupdate', tick);
    el.addEventListener('seeked', reset);
    el.addEventListener('play', reset);
    return () => {
      el.removeEventListener('timeupdate', tick);
      el.removeEventListener('seeked', reset);
      el.removeEventListener('play', reset);
    };
  }, [src]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.canPlayType('application/vnd.apple.mpegurl')) {
      el.src = src;
      return () => {
        el.removeAttribute('src');
        el.load();
      };
    }
    let cancelled = false;
    let destroy: (() => void) | null = null;
    void import('hls.js').then(({ default: Hls }) => {
      if (cancelled) return;
      if (!Hls.isSupported()) {
        el.src = src;
        return;
      }
      const hls = new Hls();
      hls.loadSource(src);
      hls.attachMedia(el);
      destroy = () => hls.destroy();
    });
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [src]);

  return video ? (
    <video ref={ref} controls playsInline style={{ width: '100%', maxHeight: 320, background: '#000', borderRadius: 8 }} />
  ) : (
    <audio ref={ref} controls style={{ width: '100%' }} />
  );
}
