import { useLayoutEffect, useRef, useState } from 'react';
import { assetUrl, rewriteAssetRefs } from '../utils/assetUrl';
import { applyImageOverrides, type ImageOverrideMap } from '../utils/imageOverrides';

/**
 * Stylesheet halaman diambil dari Storage Supabase, lalu isinya diproses urut:
 * override gambar admin dulu (kuncinya masih path asli), baru referensi aset
 * dipetakan ke Storage. Urutan ini menjaga override lama tetap cocok.
 */
export function usePageStylesheet(css: string | undefined, enabled: boolean, overrides?: ImageOverrideMap) {
  const [ready, setReady] = useState(!enabled || !css);
  const [sourceText, setSourceText] = useState<string | null>(null);
  const styleRef = useRef<HTMLStyleElement | null>(null);
  const hasOverrides = Boolean(overrides && Object.keys(overrides).length);

  useLayoutEffect(() => {
    if (!enabled || !css) {
      setReady(true);
      setSourceText(null);
      return;
    }

    setReady(false);
    let alive = true;
    const style = document.createElement('style');
    style.dataset.bydreamyPageStyle = css;
    styleRef.current = style;

    fetch(assetUrl(`/site-css/${css}`))
      .then((response) => {
        if (!response.ok) throw new Error(`Stylesheet ${css} tidak ditemukan`);
        return response.text();
      })
      .then((text) => {
        if (!alive) return;
        setSourceText(text);
        setReady(true);
      })
      .catch((error) => {
        if (!alive) return;
        console.error(`[assets] gagal memuat stylesheet ${css}`, error);
        setReady(true);
      });

    return () => {
      alive = false;
      style.remove();
      if (styleRef.current === style) styleRef.current = null;
    };
  }, [css, enabled]);

  useLayoutEffect(() => {
    const style = styleRef.current;
    if (!style || sourceText === null) return;
    const patched = hasOverrides ? applyImageOverrides(sourceText, overrides) : sourceText;
    style.textContent = rewriteAssetRefs(patched);
    document.head.appendChild(style);
  }, [sourceText, hasOverrides, overrides]);

  return ready;
}
