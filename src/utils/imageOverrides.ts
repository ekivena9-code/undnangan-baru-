import { mediaRefId } from './mediaRef';

export type ImageOverrideMap = Record<string, string>;

/**
 * Nilai penanda saat admin menghapus (menyembunyikan) sebuah gambar dari
 * undangan. Dipakai sebagai nilai override agar tersimpan bersama map lain,
 * namun diabaikan saat mengganti URL dan ditangani di sisi render.
 */
export const HIDDEN_IMAGE_VALUE = '__hidden__';

export function isHiddenImageOverride(value: string | undefined): boolean {
  return value === HIDDEN_IMAGE_VALUE;
}

/**
 * Nilai override boleh berupa URL langsung atau token `media:<id>` agar aset
 * unggahan hanya disimpan sekali di Media. Nilai penanda gambar tersembunyi
 * dilewati karena bukan URL.
 */
export function resolveImageOverrides(
  overrides: ImageOverrideMap | undefined,
  media: { id: number; url: string }[] | undefined,
): ImageOverrideMap {
  if (!overrides) return {};
  const byId = new Map((media || []).map((item) => [item.id, item.url]));
  const resolved: ImageOverrideMap = {};
  Object.entries(overrides).forEach(([from, to]) => {
    if (!from || !to || isHiddenImageOverride(to)) return;
    const id = mediaRefId(to);
    if (id !== null) {
      const url = byId.get(id);
      if (url) resolved[from] = url;
      return;
    }
    resolved[from] = to;
  });
  return resolved;
}

/**
 * Ganti referensi gambar asli (HTML maupun CSS) dengan aset pilihan admin.
 * Semua URL dalam satu grup (src, srcset, background) dipetakan ke URL yang sama,
 * sehingga varian ukuran WordPress ikut terganti tanpa mengubah markup lain.
 */
export function applyImageOverrides(markup: string, overrides?: ImageOverrideMap): string {
  if (!overrides) return markup;
  const entries = Object.entries(overrides).filter(
    ([from, to]) => from && to && from !== to && !isHiddenImageOverride(to),
  );
  if (!entries.length) return markup;

  let output = markup;
  entries
    .sort(([a], [b]) => b.length - a.length)
    .forEach(([from, to]) => {
      output = output.split(from).join(to);
      // Elementor menyimpan URL di `data-settings` sebagai JSON dengan slash
      // ter-escape (`https:\/\/...`). Ganti juga bentuk itu agar video dan
      // background video ikut berubah.
      const escaped = from.replace(/\//g, '\\/');
      if (escaped !== from) output = output.split(escaped).join(to);
    });
  return output;
}
