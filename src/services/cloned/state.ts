import { decodeHtmlEntities } from '../../utils/html';
import { isHiddenImageOverride } from '../../utils/imageOverrides';
import type { Cleanup, ClonedPageContext } from './types';

const COUNTDOWN_PREFIX = 'countdown::';

/** Normalisasi referensi aset: buang query/hash, escape slash JSON, dan varian ukuran. */
function normalizeAssetRef(value: string): string {
  const decoded = decodeHtmlEntities(value).trim().replace(/\\\//g, '/');
  let path = decoded;
  try {
    path = new URL(decoded, window.location.origin).pathname;
  } catch {
    /* retain non-URL asset references */
  }

  return path
    .replace(/\\\//g, '/')
    .split('?')[0]
    .split('#')[0]
    .replace(/^\/storage\/v1\/object\/public\/[^/]+(?=\/)/i, '')
    .replace(/-\d+x\d+(?=\.[a-z0-9]+$)/i, '');
}

function assetRefsOf(element: HTMLElement): string[] {
  const refs: string[] = [];
  ['src', 'data-src', 'data-thumbnail', 'srcset', 'href', 'style', 'data-settings'].forEach((attr) => {
    const value = element.getAttribute(attr);
    if (!value) return;
    const decoded = decodeHtmlEntities(value).replace(/\\\//g, '/');
    const urls = decoded.match(/(?:https?:\/\/|\/\/|\/)[^"'\\\s),;]+/g);
    refs.push(...(urls?.length ? urls : [decoded]));
  });
  return refs;
}

/** Elemen yang disembunyikan saat gambarnya dihapus (kartu galeri, slide, atau widget gambar). */
function imageHideTarget(element: HTMLElement): HTMLElement {
  return (
    element.closest<HTMLElement>('.e-gallery-item, .elementor-image-carousel-item, .swiper-slide') ||
    element.closest<HTMLElement>('.elementor-widget-image, figure, picture') ||
    element
  );
}

/** Sembunyikan gambar yang dihapus admin: <img> dihilangkan, background dikosongkan. */
function hideImageRefs(root: HTMLElement, keys: string[], cleanups: Cleanup[]) {
  const normalizedKeys = keys.map(normalizeAssetRef).filter(Boolean);
  if (!normalizedKeys.length) return;
  const matches = (value: string) => {
    const normalized = normalizeAssetRef(value);
    return normalizedKeys.some((key) => normalized === key || normalized.endsWith(`/${key}`));
  };
  const hiddenTargets = new Set<HTMLElement>();
  const hide = (target: HTMLElement) => {
    if (hiddenTargets.has(target)) return;
    hiddenTargets.add(target);
    const previous = target.style.display;
    target.style.display = 'none';
    cleanups.push(() => {
      target.style.display = previous;
    });
  };

  root.querySelectorAll<HTMLElement>('img, source, [data-thumbnail], [style], [data-settings]').forEach((element) => {
    if (!assetRefsOf(element).some(matches)) return;
    const tag = element.tagName;
    const videoWidget = element.closest<HTMLElement>('.elementor-widget-video');
    if (videoWidget) {
      // Widget video (YouTube/Vimeo/file) tidak punya <img>: sembunyikan
      // seluruh widget-nya, bukan sekadar mengosongkan background.
      hide(videoWidget);
      return;
    }
    const galleryItem = element.closest<HTMLElement>('.e-gallery-item');
    if (galleryItem) {
      hide(galleryItem);
      return;
    }
    if ((tag !== 'IMG' && tag !== 'SOURCE') && (element.hasAttribute('style') || element.hasAttribute('data-settings'))) {
      const previous = element.style.backgroundImage;
      element.style.setProperty('background-image', 'none', 'important');
      cleanups.push(() => {
        element.style.backgroundImage = previous;
      });
      return;
    }
    const target = imageHideTarget(element);
    hide(target);
  });
}

function textTarget(root: HTMLElement, key: string): HTMLElement | null {
  const separator = key.indexOf('::path:');
  const widgetId = separator < 0 ? key : key.slice(0, separator);
  let target = root.querySelector<HTMLElement>(`[data-id="${widgetId}"]`);
  if (!target || separator < 0) return target;

  const path = key.slice(separator + '::path:'.length);
  for (const indexText of path.split('.')) {
    const index = Number(indexText);
    if (!Number.isInteger(index)) return null;
    target = target.children.item(index) as HTMLElement | null;
    if (!target) return null;
  }
  return target;
}

function resolveTextTarget(root: HTMLElement, id: string): HTMLElement | null {
  const separator = id.indexOf('::path:');
  const widget = root.querySelector<HTMLElement>(`[data-id="${separator < 0 ? id : id.slice(0, separator)}"]`);
  if (!widget) return null;
  if (separator >= 0) return textTarget(root, id);
  return (
    widget.querySelector<HTMLElement>('.elementor-heading-title') ||
    widget.querySelector<HTMLElement>('.elementor-text-editor') ||
    widget.querySelector<HTMLElement>('.elementor-widget-container') ||
    widget
  );
}

function fontXHeightRatio(fontFamily: string): number {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return 0.5;
  context.font = `100px ${fontFamily}`;
  const height = context.measureText('x').actualBoundingBoxAscent;
  return height > 0 ? height / 100 : 0.5;
}

function applyFontOverride(target: HTMLElement, font: string, cleanups: Cleanup[]) {
  const originalStyle = getComputedStyle(target);
  const originalFamily = originalStyle.fontFamily;
  const originalSize = Number.parseFloat(originalStyle.fontSize);
  const previousFamily = target.style.fontFamily;
  const previousSizeAdjust = target.style.fontSizeAdjust;
  const previousFontSize = target.style.getPropertyValue('font-size');
  const previousFontSizePriority = target.style.getPropertyPriority('font-size');
  let active = true;

  void Promise.all([
    document.fonts.load(`100px ${originalFamily}`),
    document.fonts.load(`100px ${font}`),
  ])
    .catch(() => [])
    .then(() => {
      if (!active) return;
      const originalRatio = fontXHeightRatio(originalFamily);
      if (CSS.supports('font-size-adjust: 0.5')) {
        target.style.fontSizeAdjust = String(originalRatio);
        target.style.fontFamily = font;
        return;
      }

      const selectedRatio = fontXHeightRatio(font);
      if (originalSize > 0 && selectedRatio > 0) {
        target.style.setProperty(
          'font-size',
          `${(originalSize * originalRatio) / selectedRatio}px`,
          'important',
        );
      }
      target.style.fontFamily = font;
    });

  cleanups.push(() => {
    active = false;
    target.style.fontFamily = previousFamily;
    target.style.fontSizeAdjust = previousSizeAdjust;
    if (previousFontSize) target.style.setProperty('font-size', previousFontSize, previousFontSizePriority);
    else target.style.removeProperty('font-size');
  });
}

function setTextPreservingChildElements(target: HTMLElement, text: string) {
  const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
  const firstText = walker.nextNode();
  if (!firstText) {
    target.prepend(document.createTextNode(text));
    return;
  }

  firstText.textContent = text;
  let nextText = walker.nextNode();
  while (nextText) {
    nextText.textContent = '';
    nextText = walker.nextNode();
  }
}

function captureText(target: HTMLElement): () => void {
  const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
  const nodes: Array<{ node: Text; value: string }> = [];
  let current = walker.nextNode();
  while (current) {
    nodes.push({ node: current as Text, value: current.textContent || '' });
    current = walker.nextNode();
  }
  return () => {
    if (!nodes.length) {
      if (target.firstChild?.nodeType === Node.TEXT_NODE) target.firstChild.remove();
      return;
    }
    nodes.forEach(({ node, value }) => {
      if (node.isConnected) node.textContent = value;
    });
  };
}

function syncGiftDestinationOptions(root: HTMLElement, cleanups: Cleanup[]) {
  const giftList = root.querySelector<HTMLElement>('#gift-list');
  const select = giftList?.querySelector<HTMLSelectElement>('.wdp-wa-form select.wdp-form-option');
  if (!giftList || !select) return;

  const banks: Array<{ pattern: RegExp; label: string }> = [
    { pattern: /sea.?bank/i, label: 'SeaBank' },
    { pattern: /mandiri/i, label: 'Mandiri' },
    { pattern: /bca/i, label: 'BCA' },
    { pattern: /bni/i, label: 'BNI' },
    { pattern: /bri/i, label: 'BRI' },
    { pattern: /go.?pay/i, label: 'GoPay' },
    { pattern: /dana/i, label: 'DANA' },
    { pattern: /ovo/i, label: 'OVO' },
    { pattern: /shopee.?pay/i, label: 'ShopeePay' },
  ];
  const bankOptionPattern = /\b(?:bca|bni|bri|mandiri|sea.?bank|go.?pay|dana|ovo|shopee.?pay)\b/i;
  const namedCards = Array.from(giftList.querySelectorAll<HTMLElement>('.giftCard, .adm-custom-gift-card'));
  const cards = namedCards.length
    ? namedCards
    : Array.from(giftList.children).filter(
        (element): element is HTMLElement => element instanceof HTMLElement && Boolean(element.querySelector('.wdp-copy-btn')),
      );
  const destinations = cards
    .filter((card) => !card.classList.contains('hiddenn') && getComputedStyle(card).display !== 'none')
    .map((card) => {
      const details = Array.from(card.querySelectorAll('.elementor-heading-title, .elementor-widget-text-editor p'))
        .map((detail) => detail.textContent?.replace(/\s+/g, ' ').trim() || '')
        .filter(Boolean);
      const accountNumber = details.find(
        (detail) => /^\d[\d\s.-]*$/.test(detail) && detail.replace(/\D/g, '').length >= 6,
      );
      if (!accountNumber) return '';

      const logo = card.querySelector<HTMLImageElement>('.elementor-widget-image img');
      const logoDescription = `${logo?.alt || ''} ${logo?.getAttribute('src') || ''} ${logo?.getAttribute('srcset') || ''}`;
      const bank = banks.find(({ pattern }) => pattern.test(logoDescription))?.label ||
        details.find((detail) => banks.some(({ pattern }) => pattern.test(detail)));
      const holder = details.find(
        (detail) => detail !== accountNumber && /[a-z]/i.test(detail) && !banks.some(({ pattern }) => pattern.test(detail)),
      );
      return [bank, accountNumber, holder ? `a.n. ${holder}` : ''].filter(Boolean).join(' - ');
    })
    .filter((destination, index, all) => Boolean(destination) && all.indexOf(destination) === index);

  if (!destinations.length) return;

  const previousOptions = Array.from(select.options, (option) => option.cloneNode(true) as HTMLOptionElement);
  const previousValue = select.value;
  const isPlaceholder = (option: HTMLOptionElement) =>
    option.disabled || /rekening\/alamat tujuan|pilih/i.test(option.textContent || '');
  const placeholders = previousOptions.filter(isPlaceholder);
  const extras = previousOptions.filter((option) =>
    !isPlaceholder(option) &&
    !bankOptionPattern.test(`${option.value} ${option.textContent || ''}`) &&
    !/\d{6,}/.test(`${option.value} ${option.textContent || ''}`),
  );
  const accountOptions = destinations.map((destination) => new Option(destination, destination));
  const nextOptions = [...placeholders, ...accountOptions, ...extras];
  select.replaceChildren(...nextOptions);
  select.value = nextOptions.some((option) => option.value === previousValue) ? previousValue : placeholders[0]?.value || '';

  cleanups.push(() => {
    select.replaceChildren(...previousOptions);
    select.value = previousValue;
  });
}

function hasVisibleGiftContent(card: HTMLElement): boolean {
  return Array.from(card.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6, p, img, a')).some((element) => {
    const style = getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    if (element instanceof HTMLImageElement) return Boolean(element.currentSrc || element.src);
    return Boolean(element.textContent?.replace(/\s+/g, ' ').trim());
  });
}

/** Sembunyikan kartu dan tombol katalog kado jika semua produknya dimatikan di editor. */
function hideEmptyGiftRegistry(root: HTMLElement, cleanups: Cleanup[]) {
  const registry = root.querySelector<HTMLElement>('#gift-registry');
  if (!registry) return;

  const productCards = Array.from(registry.querySelectorAll<HTMLElement>('.giftCard:not(.hiddenn)'));
  if (!productCards.length || productCards.some(hasVisibleGiftContent)) return;

  const emptyContainers = new Set<HTMLElement>();
  productCards.forEach((card) => {
    let container = card;
    while (container.parentElement && container.parentElement !== registry) container = container.parentElement;
    emptyContainers.add(container);
  });

  const hidden: Array<{ element: HTMLElement; display: string }> = [];
  const hide = (element: HTMLElement) => {
    if (hidden.some(({ element: target }) => target === element)) return;
    hidden.push({ element, display: element.style.display });
    element.style.display = 'none';
  };

  emptyContainers.forEach(hide);
  registry.querySelectorAll<HTMLElement>('.elementor-widget-button').forEach((widget) => {
    if (/lihat semua kado/i.test(widget.textContent || '')) hide(widget);
  });

  cleanups.push(() => {
    hidden.forEach(({ element, display }) => {
      if (element.isConnected) element.style.display = display;
    });
  });
}

/**
 * Mirrors the document state a fresh WordPress request would have: body
 * classes, page title, scroll position, section visibility and copy edits.
 */
export function applyPageState({ page, root, cleanups }: ClonedPageContext) {
  const previousBodyClass = document.body.className;
  document.body.className = [
    'cloned-body',
    'wp-singular',
    'page-template',
    'elementor-default',
    'elementor-template-canvas',
    'elementor-kit-7',
    'elementor-page',
    `elementor-page-${page.id}`,
    `page-id-${page.id}`,
  ].join(' ');

  document.title = decodeHtmlEntities(page.title);

  window.scrollTo(0, 0);

  (page.hiddenSectionIds || []).forEach((id) => {
    root.querySelectorAll<HTMLElement>(`[data-id="${id}"]`).forEach((element) => {
      const previous = element.style.display;
      element.style.display = 'none';
      cleanups.push(() => {
        element.style.display = previous;
      });
    });
  });

  Object.keys(page.textOverrides || {})
    .filter((id) => id.startsWith('hidden::'))
    .forEach((id) => {
      const target = resolveTextTarget(root, id.slice('hidden::'.length));
      if (!target) return;
      const previous = target.style.display;
      target.style.display = 'none';
      cleanups.push(() => {
        target.style.display = previous;
      });
    });

  const hiddenImageKeys = Object.entries(page.imageOverrides || {})
    .filter(([, value]) => isHiddenImageOverride(value))
    .map(([key]) => key);
  hideImageRefs(root, hiddenImageKeys, cleanups);

  Object.entries(page.textOverrides || {})
    .filter(([id]) => id.startsWith('custom::'))
    .forEach(([id, text]) => {
      const sectionId = id.split('::')[1];
      const section = root.querySelector<HTMLElement>(`[data-id="${sectionId}"]`);
      if (!section) return;
      const paragraph = document.createElement('p');
      paragraph.className = 'adm-custom-text';
      paragraph.textContent = text;
      section.appendChild(paragraph);
      const font = page.fontOverrides?.[id];
      if (font) applyFontOverride(paragraph, font, cleanups);
      cleanups.push(() => paragraph.remove());
    });

  Object.entries(page.textOverrides || {})
    .filter(([id]) => id.startsWith('gift-account::'))
    .forEach(([id, value]) => {
      let account: { bank?: unknown; number?: unknown; holder?: unknown };
      try {
        account = JSON.parse(value);
      } catch {
        return;
      }

      const [, sectionId] = id.split('::');
      const section = Array.from(root.querySelectorAll<HTMLElement>('[data-id]')).find(
        (element) => element.dataset.id === sectionId,
      );
      const giftList = section?.querySelector<HTMLElement>('#gift-list');
      const templateCard = giftList?.querySelector<HTMLElement>('.giftCard');
      const bank = typeof account.bank === 'string' ? account.bank : '';
      const number = typeof account.number === 'string' ? account.number : '';
      const holder = typeof account.holder === 'string' ? account.holder : '';
      if (!giftList || !templateCard) return;

      const card = templateCard.cloneNode(true) as HTMLElement;
      card.classList.add('adm-custom-gift-card');
      card.removeAttribute('data-id');
      card.querySelectorAll<HTMLElement>('[data-id]').forEach((element) => element.removeAttribute('data-id'));
      const paragraphs = card.querySelectorAll<HTMLParagraphElement>('.elementor-widget-text-editor p');
      if (paragraphs.length < 3) return;
      setTextPreservingChildElements(paragraphs[0], bank);
      setTextPreservingChildElements(paragraphs[1], number);
      setTextPreservingChildElements(paragraphs[2], holder);

      const copyButton = card.querySelector<HTMLAnchorElement>('.wdp-copy-btn');
      copyButton?.setAttribute('data-clipboard-text', number);
      const copyContent = card.querySelector<HTMLElement>('.copy-content');
      if (copyContent) copyContent.textContent = number;
      copyButton?.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
        void navigator.clipboard?.writeText(number).catch(() => undefined);
      });

      const deliveryCard = Array.from(giftList.children).find(
        (element) => element instanceof HTMLElement && element.matches('.giftCard') && /kirim kado/i.test(element.textContent || ''),
      );
      const confirmationBlock = Array.from(giftList.children).find(
        (element) => element instanceof HTMLElement && Boolean(element.querySelector('.elementor-widget-weddingpress-forms')),
      );
      giftList.insertBefore(card, deliveryCard || confirmationBlock || null);
      cleanups.push(() => card.remove());
    });

  Object.entries(page.textOverrides || {}).forEach(([id, text]) => {
    if (id.startsWith('hidden::') || id.startsWith('custom::') || id.startsWith('gift-account::')) return;
    const target = resolveTextTarget(root, id);
    if (!target) return;
    const restore = captureText(target);
    if (id.includes('::path:')) {
      setTextPreservingChildElements(target, text);
      if (/\r?\n/.test(text)) {
        // Teks multi-baris butuh `pre-wrap` agar jeda baris dari editor tetap
        // tampil. Perataan sengaja TIDAK dipaksa: biarkan template yang
        // menentukan (mis. paragraf salam rata tengah, sedangkan kartu timeline
        // rata kiri) supaya teks mengikuti desain halaman masing-masing.
        const previousWhiteSpace = target.style.whiteSpace;
        target.style.whiteSpace = 'pre-wrap';
        cleanups.push(() => {
          target.style.whiteSpace = previousWhiteSpace;
        });
      }
    } else target.textContent = text;
    cleanups.push(restore);
  });

  syncGiftDestinationOptions(root, cleanups);
  hideEmptyGiftRegistry(root, cleanups);

  Object.entries(page.fontOverrides || {}).forEach(([id, font]) => {
    if (!font) return;
    const target = resolveTextTarget(root, id);
    if (!target) return;
    applyFontOverride(target, font, cleanups);
  });

  Object.entries(page.linkOverrides || {}).forEach(([from, to]) => {
    // Override per widget dipakai karena beberapa tombol bisa punya URL
    // placeholder yang sama (misal dua "@username" pada section couple).
    if (from.endsWith('::link')) {
      const widgetId = from.slice(0, -'::link'.length);
      const widget = root.querySelector<HTMLElement>(`[data-id="${widgetId}"]`);
      widget?.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((anchor) => {
        const previous = anchor.getAttribute('href');
        anchor.setAttribute('href', to);
        cleanups.push(() => {
          if (!anchor.isConnected) return;
          if (previous === null) anchor.removeAttribute('href');
          else anchor.setAttribute('href', previous);
        });
      });
      return;
    }
    root.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((anchor) => {
      if (anchor.getAttribute('href') !== from) return;
      anchor.setAttribute('href', to);
      cleanups.push(() => {
        if (anchor.isConnected) anchor.setAttribute('href', from);
      });
    });
  });

  Object.entries(page.textOverrides || {})
    .filter(([id]) => id.startsWith(COUNTDOWN_PREFIX))
    .forEach(([id, timestamp]) => {
      if (!timestamp) return;
      const widgetId = id.slice(COUNTDOWN_PREFIX.length);
      const wrapper = root
        .querySelector<HTMLElement>(`[data-id="${widgetId}"]`)
        ?.querySelector<HTMLElement>('.elementor-countdown-wrapper[data-date]');
      if (!wrapper) return;
      const previous = wrapper.getAttribute('data-date');
      wrapper.setAttribute('data-date', timestamp);
      cleanups.push(() => {
        if (!wrapper.isConnected) return;
        if (previous === null) wrapper.removeAttribute('data-date');
        else wrapper.setAttribute('data-date', previous);
      });
    });

  cleanups.push(() => {
    document.body.className = previousBodyClass;
    document.body.style.overflow = '';
    document.body.style.overflowY = '';
    window.onscroll = null;
  });
}
