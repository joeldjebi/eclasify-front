import { useEffect, useRef } from 'react';

/** Lecteur HLS : natif si le navigateur sait (Safari), sinon hls.js chargé à la demande. */
export function HlsPlayer({ src, video }: { src: string; video: boolean }) {
  const ref = useRef<HTMLVideoElement & HTMLAudioElement>(null);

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
