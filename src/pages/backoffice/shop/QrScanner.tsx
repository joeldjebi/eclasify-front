import { Alert, Box, Text } from '@mantine/core';
import jsQR from 'jsqr';
import { useEffect, useRef, useState } from 'react';
import { useT } from '@/i18n';

const hasCamera = () => typeof navigator.mediaDevices?.getUserMedia === 'function';

/**
 * Lecture d'un QR avec la caméra (arrière si possible). Appelle `onScan` une seule fois avec le
 * texte lu, puis coupe la caméra. La caméra exige HTTPS (ou localhost) et l'accord de l'utilisateur.
 */
export function QrScanner({ onScan }: { onScan: (text: string) => void }) {
  const { t } = useT();
  const videoRef = useRef<HTMLVideoElement>(null);
  const onScanRef = useRef(onScan);
  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);
  const [error, setError] = useState<string | null>(() =>
    hasCamera() ? null : t('shop.pickup.cameraUnsupported'),
  );

  useEffect(() => {
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const stop = () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
    };

    const tick = () => {
      const video = videoRef.current;
      if (stopped || !video || !ctx) return;
      if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
        // Image réduite : la lecture reste fluide sur un téléphone
        const scale = Math.min(1, 640 / video.videoWidth);
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const found = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' });
        if (found?.data) {
          stop();
          onScanRef.current(found.data);
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };

    if (!hasCamera()) return;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then(async (s) => {
        if (stopped) {
          s.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = s;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = s;
        await video.play();
        frame = requestAnimationFrame(tick);
      })
      .catch((e: unknown) => {
        const denied = e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
        setError(denied ? t('shop.pickup.cameraDenied') : t('shop.pickup.cameraError'));
      });
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error) {
    return (
      <Alert color="orange" variant="light" radius="lg">
        {error}
      </Alert>
    );
  }
  return (
    <Box>
      <Box style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', background: '#000', aspectRatio: '1 / 1' }}>
        <video ref={videoRef} muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        <Box
          style={{
            position: 'absolute',
            inset: '18%',
            border: '3px solid rgba(255,255,255,0.85)',
            borderRadius: 16,
            pointerEvents: 'none',
          }}
        />
      </Box>
      <Text size="sm" c="dimmed" ta="center" mt="sm">
        {t('shop.pickup.scanHint')}
      </Text>
    </Box>
  );
}
