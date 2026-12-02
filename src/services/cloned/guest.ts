import type { ClonedPageContext } from './types';

/**
 * Tautan undangan yang dibagikan admin lewat modal "Bagikan" membawa nama tamu
 * pada query `?to=`. Cover template menampilkan teks tetap "Tamu Undangan",
 * jadi teks itu diganti nama tamu saat halaman dibuka.
 */
const GUEST_PARAM = 'to';
const PLACEHOLDER = 'tamu undangan';

function normalize(value: string | null): string {
  return (value || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

export function applyGuestName({ root }: ClonedPageContext) {
  const name = new URLSearchParams(window.location.search).get(GUEST_PARAM)?.trim();
  if (!name) return;

  const headings = Array.from(root.querySelectorAll<HTMLElement>('.elementor-heading-title'));
  if (!headings.length) return;

  // Cover satu baris, mis. "Kepada Yth. Tamu Undangan".
  const combined = headings.find((heading) => {
    const text = normalize(heading.textContent);
    return text.startsWith('kepada') && text.endsWith(PLACEHOLDER);
  });
  if (combined) {
    const label = (combined.textContent || '').replace(/\s*tamu undangan\s*$/i, '').trim();
    combined.textContent = `${label} ${name}`.trim();
    return;
  }

  // Cover dua baris: baris "Kepada ..." lalu baris nama tamu di grup yang sama.
  const greeting = headings.find((heading) => normalize(heading.textContent).startsWith('kepada'));
  const scope = greeting?.closest<HTMLElement>('.elementor-widget-wrap') || root;
  const target =
    Array.from(scope.querySelectorAll<HTMLElement>('.elementor-heading-title')).find(
      (heading) => normalize(heading.textContent) === PLACEHOLDER,
    ) || headings.find((heading) => normalize(heading.textContent) === PLACEHOLDER);

  if (target) target.textContent = name;
}
