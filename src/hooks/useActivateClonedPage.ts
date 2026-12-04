import { useLayoutEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import type { PageRecord } from '../data/types';
import { activateClonedPage } from '../services/cloned';

export function useActivateClonedPage(
  rootRef: React.RefObject<HTMLElement>,
  page: PageRecord | undefined,
  htmlLoaded: boolean,
) {
  const navigate = useNavigate();
  const cleanup = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    if (!rootRef.current || !page || !htmlLoaded) return;
    cleanup.current = activateClonedPage({ page, root: rootRef.current, navigate });
    return () => {
      // Template undangan mengunci scroll lewat `body.style.overflowY` dan
      // `window.onscroll`; tanpa ini, halaman admin berikutnya ikut terkunci.
      cleanup.current?.();
      cleanup.current = null;
    };
  }, [
    rootRef,
    page?.id,
    page?.contentHtml,
    page?.hiddenSectionIds,
    page?.textOverrides,
    page?.fontOverrides,
    page?.linkOverrides,
    page?.imageOverrides,
    page?.extraHtml,
    htmlLoaded,
    navigate,
  ]);
}
