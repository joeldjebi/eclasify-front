import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Nom d'un ministère sur une ligne : le nom complet s'il tient dans la place disponible,
 * sinon le sigle ; sans sigle, le nom tronqué avec « … ».
 */
export function OrgName({ name, acronym }: { name: string; acronym?: string | null }) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const [tooLong, setTooLong] = useState(false);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    // Le nom complet reste dans le flux (invisible si le sigle est affiché) : il sert de mesure
    const check = () => setTooLong(box.scrollWidth > box.clientWidth + 0.5);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(box);
    return () => observer.disconnect();
  }, [name]);

  const showAcronym = tooLong && Boolean(acronym);
  return (
    <span
      ref={boxRef}
      title={tooLong ? name : undefined}
      style={{
        display: 'block',
        position: 'relative',
        overflow: 'hidden',
        textOverflow: showAcronym ? 'clip' : 'ellipsis',
        whiteSpace: 'nowrap',
        minWidth: 0,
      }}
    >
      <span aria-hidden={showAcronym || undefined} style={{ visibility: showAcronym ? 'hidden' : undefined }}>
        {name}
      </span>
      {showAcronym && <span style={{ position: 'absolute', left: 0, top: 0 }}>{acronym}</span>}
    </span>
  );
}
