import {
  collectCssBackgrounds,
  collectPageImages,
  collectSectionMedia,
  categorizeImage,
  isOrnament,
  mergePageImageGroups,
  type MediaRole,
  type PageImageGroup,
} from '../../../utils/pageAssets';
import type { SectionCountdown, SectionHeading, SectionInfo, SectionLink } from './types';

const EDITABLE_TEXT_TARGETS = [
  {
    selector:
      '.elementor-widget-text-editor .elementor-widget-container > p, .elementor-widget-text-editor .elementor-widget-container > ul > li, .elementor-widget-text-editor .elementor-widget-container > ol > li',
    tag: 'p',
    label: 'Paragraf',
  },
  { selector: '.elementor-button-text', tag: 'button', label: 'Teks tombol' },
  { selector: '.elementor-icon-list-text', tag: 'span', label: 'Teks daftar' },
  { selector: '.elementor-icon-box-title, .elementor-image-box-title', tag: 'span', label: 'Judul fitur', linkChild: true },
  { selector: '.elementor-icon-box-description, .elementor-image-box-description', tag: 'p', label: 'Deskripsi fitur' },
  { selector: '.elementor-counter-title', tag: 'span', label: 'Judul angka' },
  { selector: '.elementor-counter-number-prefix, .elementor-counter-number, .elementor-counter-number-suffix', tag: 'span', label: 'Angka' },
  { selector: '.elementor-progress-title', tag: 'span', label: 'Label progres' },
  { selector: '.elementor-accordion-title', tag: 'span', label: 'Judul akordeon' },
  { selector: '.elementor-tab-title', tag: 'span', label: 'Judul tab' },
  { selector: '.elementor-tab-content > p, .elementor-tab-content li', tag: 'p', label: 'Isi tab' },
  { selector: '.pp-timeline-card-title', tag: 'span', label: 'Judul cerita' },
  {
    selector: '.pp-timeline-card-content > p, .pp-timeline-card-content > ul > li, .pp-timeline-card-content > ol > li',
    tag: 'p',
    label: 'Isi cerita',
  },
  { selector: '.elementor-price-list-title', tag: 'span', label: 'Nama item' },
  { selector: '.elementor-price-list-price', tag: 'span', label: 'Harga' },
  { selector: '.elementor-price-list-description', tag: 'p', label: 'Deskripsi item' },
  { selector: '.elementor-testimonial__text', tag: 'p', label: 'Testimoni' },
  { selector: '.elementor-testimonial__name', tag: 'span', label: 'Nama pemberi testimoni' },
  { selector: '.elementor-testimonial__title', tag: 'span', label: 'Jabatan pemberi testimoni' },
  { selector: '.elementor-cta__title', tag: 'span', label: 'Judul ajakan' },
  { selector: '.elementor-cta__description', tag: 'p', label: 'Deskripsi ajakan' },
  { selector: '.elementor-cta__button', tag: 'a', label: 'Teks tombol' },
];

function cleanText(value: string | null | undefined): string {
  return (value || '').replace(/\s+/g, ' ').trim();
}

/** Terjemahan singkat data-widget_type Elementor supaya judul section tidak menampilkan jargon mentah. */
const WIDGET_LABELS: Record<string, string> = {
  'heading.default': 'Judul',
  'text-editor.default': 'Paragraf Teks',
  'button.default': 'Tombol',
  'image.default': 'Gambar',
  'image-gallery.default': 'Galeri Foto',
  'image-carousel.default': 'Karusel Foto',
  'video.default': 'Video',
  'audio.default': 'Musik',
  'icon.default': 'Ikon',
  'icon-list.default': 'Daftar Ikon',
  'icon-box.default': 'Kotak Ikon',
  'image-box.default': 'Kotak Gambar',
  'divider.default': 'Pembatas',
  'spacer.default': 'Jarak Kosong',
  'google_maps.default': 'Peta Lokasi',
  'counter.default': 'Angka Statistik',
  'progress.default': 'Progres',
  'accordion.default': 'Akordeon',
  'tabs.default': 'Tab',
  'testimonial.default': 'Testimoni',
  'html.default': 'Konten Khusus',
  'text-path.default': 'Teks Melengkung',
  'weddingpress-countdown.default': 'Hitung Mundur',
  'weddingpress-datekit.default': 'Tanggal Acara',
  'weddingpress-forms.default': 'Formulir',
};

function widgetLabel(widgetType: string): string {
  if (!widgetType) return '';
  const known = WIDGET_LABELS[widgetType];
  if (known) return known;
  const base = widgetType.split('.')[0].replace(/[-_]/g, ' ').trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : '';
}

function isInstagramButton(target: Element): boolean {
  const link = target.closest('a[href]');
  return /instagram|@username/i.test(`${link?.getAttribute('href') || ''} ${cleanText(target.textContent)}`);
}

const HIDDEN_VIEWPORT_CLASSES = ['elementor-hidden-desktop', 'elementor-hidden-tablet', 'elementor-hidden-mobile'];

function isHiddenTarget(element: Element, section: Element): boolean {
  let current: Element | null = element;
  while (current) {
    const style = current.getAttribute('style') || '';
    const hiddenInlineStyle = /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)\s*(?:!important\s*)?(?:;|$)/i.test(
      style,
    );
    if (
      current.hasAttribute('hidden') ||
      current.getAttribute('aria-hidden') === 'true' ||
      current.classList.contains('d-none') ||
      HIDDEN_VIEWPORT_CLASSES.every((className) => current.classList.contains(className)) ||
      hiddenInlineStyle
    ) {
      return true;
    }
    if (current === section) break;
    current = current.parentElement;
  }
  return false;
}

function visibleSectionContent(section: Element): Element {
  const content = section.cloneNode(true) as Element;
  content.querySelectorAll('*').forEach((element) => {
    if (isHiddenTarget(element, content)) element.remove();
  });
  // Section induk yang dipertahankan bersama sub-section-nya hanya dipakai untuk
  // konten miliknya sendiri (mis. judul + paragraf "Hadiah Pernikahan"). Buang
  // sub-section bertanda agar isinya tidak dihitung dua kali.
  content.querySelectorAll('[data-bydreamy-subsection]').forEach((element) => element.remove());
  return content;
}

/** Cari heading terdekat sebelum widget gambar, misalnya "Naila" atau "Bagas". */
function precedingHeading(widget: Element, section: Element): string {
  let node: Element | null = widget;
  while (node && node !== section) {
    let previous = node.previousElementSibling;
    while (previous) {
      if (previous.matches('.elementor-heading-title')) {
        return cleanText(previous.textContent);
      }
      const headings = previous.querySelectorAll('.elementor-heading-title');
      if (headings.length) {
        return cleanText(headings[headings.length - 1].textContent);
      }
      previous = previous.previousElementSibling;
    }
    node = node.parentElement;
  }
  return '';
}

function collectGalleryUrls(section: Element): Set<string> {
  const urls = new Set<string>();
  section.querySelectorAll<HTMLElement>('.e-gallery-image').forEach((image) => {
    const thumbnail = image.getAttribute('data-thumbnail');
    if (thumbnail) urls.add(thumbnail);
    const style = image.getAttribute('style') || '';
    for (const match of style.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi)) {
      if (match[2]) urls.add(match[2]);
    }
  });
  return urls;
}

function childPath(parent: Element, target: Element): string | null {
  const indexes: number[] = [];
  let node: Element | null = target;
  while (node && node !== parent) {
    const owner = node.parentElement;
    if (!owner) return null;
    const index = Array.from(owner.children).indexOf(node);
    if (index < 0) return null;
    indexes.unshift(index);
    node = owner;
  }
  return node === parent ? indexes.join('.') : null;
}

interface CollectedText {
  heading: SectionHeading;
  element: Element;
}

function appendEditableTextTargets(section: Element, collected: CollectedText[]) {
  const existing = new Set(collected.map((item) => item.heading.id));

  EDITABLE_TEXT_TARGETS.forEach(({ selector, tag, label, linkChild }) => {
    section.querySelectorAll(selector).forEach((match) => {
      const target = linkChild ? match.querySelector('a') || match : match;
      if (isHiddenTarget(target, section)) return;
      if (label === 'Teks tombol' && !isInstagramButton(target)) return;
      const text = cleanText(target.textContent);
      const widget = target.closest('[data-widget_type][data-id]');
      const widgetId = widget?.getAttribute('data-id');
      const path = widget && childPath(widget, target);
      if (!text || !widgetId || path === null) return;

      const id = `${widgetId}::path:${path}`;
      if (existing.has(id)) return;
      existing.add(id);
      collected.push({ element: target, heading: { id, tag, text, label } });
    });
  });
}

function groupWeddingGiftHeadings(section: Element, headings: SectionHeading[]): SectionHeading[] {
  const bankDetails = section.querySelector('#gift-list');
  const giftRegistry = section.querySelector('#gift-registry');
  const confirmation = section.querySelector('.elementor-widget-weddingpress-forms')?.closest('.e-con');
  const recommendationHeading = Array.from(giftRegistry?.querySelectorAll('.elementor-heading-title') || []).find(
    (heading) => cleanText(heading.textContent).toLowerCase() === 'rekomendasi kado',
  );
  const recommendationWidget = recommendationHeading?.closest<HTMLElement>('[data-id]');
  if (!bankDetails || !giftRegistry || !recommendationWidget) return headings;

  const widgets = new Map(
    Array.from(section.querySelectorAll<HTMLElement>('[data-id]')).map((widget) => [widget.dataset.id || '', widget]),
  );

  return headings.map((heading) => {
    const widgetId = heading.id.split('::path:')[0];
    const widget = widgets.get(widgetId);
    if (widget && confirmation?.contains(widget)) {
      return { ...heading, group: { id: 'gift-confirmation', label: 'Konfirmasi Kirim Kado' } };
    }
    const deliveryCard = widget?.closest('.giftCard');
    if (deliveryCard && /kirim kado/i.test(cleanText(deliveryCard.textContent))) {
      return { ...heading, group: { id: 'gift-delivery', label: 'Kirim Kado' } };
    }
    if (widget && bankDetails.contains(widget)) {
      return { ...heading, group: { id: 'gift-accounts', label: 'Rekening' } };
    }
    if (!widget || !giftRegistry.contains(widget)) return heading;

    const afterRecommendation = Boolean(
      widget === recommendationWidget ||
        (recommendationWidget.compareDocumentPosition(widget) & Node.DOCUMENT_POSITION_FOLLOWING),
    );
    return afterRecommendation
      ? { ...heading, group: { id: 'gift-recommendations', label: 'Rekomendasi Kado' } }
      : { ...heading, group: { id: 'gift-delivery', label: 'Kirim Kado' } };
  });
}

/** Heading pendek terdekat sebelum widget, misalnya "Angel" atau "Akad". */
function nearestShortHeading(widget: Element, section: Element, fallback: string): string {
  const candidates = Array.from(section.querySelectorAll<HTMLElement>('.elementor-heading-title'))
    .filter((heading) => {
      const text = cleanText(heading.textContent);
      if (!text || text.length > 40) return false;
      if (/^(and|&|bride|groom|date\s*&?\s*place)$/i.test(text)) return false;
      if (/^(minggu|senin|selasa|rabu|kamis|jumat|sabtu)\b/i.test(text)) return false;
      if (/^\d{1,2}:\d{2}/.test(text) || /WIB$/i.test(text)) return false;
      return Boolean(heading.compareDocumentPosition(widget) & Node.DOCUMENT_POSITION_FOLLOWING);
    })
    .map((heading) => cleanText(heading.textContent));
  return candidates.length ? candidates[candidates.length - 1] : fallback;
}

/** Kumpulkan tombol bertautan supaya URL-nya bisa diisi dari form edit. */
function collectSectionLinks(section: Element, sectionLabel: string): SectionLink[] {
  const seen = new Set<string>();
  const links: SectionLink[] = [];

  section.querySelectorAll<HTMLAnchorElement>('a.elementor-button[href]').forEach((anchor) => {
    const widget = anchor.closest('[data-widget_type][data-id]');
    const widgetId = widget?.getAttribute('data-id');
    const href = anchor.getAttribute('href') || '';
    const text = cleanText(anchor.textContent);
    if (!widget || !widgetId || !href || !text || seen.has(widgetId)) return;

    const generic = /^(@username|google maps|lihat detail|view details)$/i.test(text);
    const heading = generic ? nearestShortHeading(widget, section, sectionLabel) : text;
    const kind = /instagram|@username/i.test(`${text} ${href}`)
      ? 'Instagram'
      : /maps|lokasi|location/i.test(`${text} ${href}`)
        ? 'Google Maps'
        : 'Tautan';
    seen.add(widgetId);
    links.push({
      id: `${widgetId}::link`,
      widgetId,
      label: `${kind} — ${heading}`.slice(0, 80),
      text,
      href,
    });
  });

  return links;
}

function labelImages(
  section: Element,
  sectionIndex: number,
  sectionLabel: string,
  isCover: boolean,
  isCouple: boolean,
  isGallery: boolean,
  images: PageImageGroup[],
): PageImageGroup[] {
  const galleryUrls = collectGalleryUrls(section);
  const widgetByUrl = new Map<string, Element>();
  section.querySelectorAll('.elementor-widget-image').forEach((widget) => {
    const source = widget.querySelector('img')?.getAttribute('src') || '';
    if (source) widgetByUrl.set(source, widget);
  });

  let galleryIndex = 0;
  let coupleIndex = 0;
  let otherIndex = 0;
  const fallbackLabel = /story|cerita/i.test(sectionLabel)
    ? 'Foto Cerita'
    : /rsvp|konfirmasi|kehadiran/i.test(sectionLabel)
      ? 'Foto RSVP'
      : /terima kasih|thank/i.test(sectionLabel)
        ? 'Foto Penutup'
        : 'Foto Section';

  return images.map((group) => {
    const background = group.role === 'background' || (!group.hasImg && group.sources.includes('gaya'));
    const explicitlyNamedBackground = /(?:^|[-_.])(bg|background|backdrop|texture|tekstur|latar|wallpaper|marble)(?:[-_.]|$)/i.test(
      group.name,
    );
    const couplePhoto =
      isCouple &&
      ((group.hasImg && !isOrnament(group)) ||
        (background && categorizeImage(group) === 'foto') ||
        (background && !explicitlyNamedBackground && !isOrnament(group)));

    if (couplePhoto) {
      const widget = group.urls.map((url) => widgetByUrl.get(url)).find(Boolean);
      const heading = widget ? precedingHeading(widget, section) : '';
      const usable = heading && heading.length <= 40 && !/^(and|&|bride|groom)$/i.test(heading);
      const filename = group.name.toLowerCase();
      const subject = /(?:^|[-_.])cpw(?:[-_.]|$)|wanita|perempuan/.test(filename)
        ? 'Wanita'
        : /(?:^|[-_.])cpp(?:[-_.]|$)|pria|laki/.test(filename)
          ? 'Pria'
          : '';
      coupleIndex += 1;
      return {
        ...group,
        role: 'couple',
        label: usable ? `Foto ${heading}` : `Foto Mempelai ${subject || coupleIndex}`,
      };
    }

    if (background) {
      const role: MediaRole = isCover ? 'cover' : 'background';
      return {
        ...group,
        role,
        label: isCover ? 'Gambar Cover' : `Background — ${sectionLabel || `Section ${sectionIndex + 1}`}`,
      };
    }

    if (isGallery && group.urls.some((url) => galleryUrls.has(url))) {
      galleryIndex += 1;
      return { ...group, role: 'gallery', label: `Foto Galeri ${galleryIndex}` };
    }

    if (isOrnament(group)) {
      return { ...group, role: 'ornament', label: `Ornamen — ${group.name}` };
    }

    if (isGallery) {
      galleryIndex += 1;
      return { ...group, role: 'gallery', label: `Foto Galeri ${galleryIndex}` };
    }

    otherIndex += 1;
    return {
      ...group,
      role: group.role || 'other',
      label: group.label && group.label !== group.name ? group.label : `${fallbackLabel} ${otherIndex}`,
    };
  });
}

export function parseSections(html: string, cssText = ''): SectionInfo[] {
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const container = doc.querySelector('.elementor') || doc.body;
    const isSection = (element: Element) =>
      element.matches('section.elementor-section, [data-element_type="container"], .e-con, .elementor-section');

    const candidates = [container, ...Array.from(container.querySelectorAll('[data-id]')).filter(isSection)];
    let sections: Element[] = Array.from(container.children).filter(isSection);
    let best = sections.length;
    candidates.forEach((parent) => {
      const kids = Array.from(parent.children).filter(isSection);
      if (kids.length > best) {
        sections = kids;
        best = kids.length;
      }
    });
    const header = container.querySelector('#header');
    let headerRoot = header;
    while (headerRoot?.parentElement && headerRoot.parentElement !== container) {
      headerRoot = headerRoot.parentElement;
    }
    const headerRootIndex = headerRoot ? Array.from(container.children).indexOf(headerRoot) : -1;
    const coverVisual =
      headerRootIndex > 0
        ? Array.from(container.children)
            .slice(0, headerRootIndex)
            .find(
              (candidate) =>
                isSection(candidate) &&
                /the wedding of/i.test(
                  Array.from(candidate.querySelectorAll('.elementor-heading-title'))
                    .map((heading) => cleanText(heading.textContent))
                    .join(' '),
                ) &&
                candidate.querySelector('[data-settings*="background_video_link"], video'),
            )
        : undefined;
    const fixedCoverSections = Array.from(container.querySelectorAll<HTMLElement>('.e-con[data-settings]')).filter((element) => {
      const settings = element.getAttribute('data-settings') || '';
      return /position[^,}]*fixed/i.test(settings.replace(/&quot;/g, '"')) ||
        /[&quot;]?position[&quot;]?\s*:\s*[&quot;]?fixed/i.test(settings);
    });
    const openingSections = [coverVisual, ...fixedCoverSections, header].filter(
      (section, index, all) => Boolean(section && !sections.includes(section) && all.indexOf(section) === index),
    );
    sections = [...openingSections, ...sections].filter((section) => !isHiddenTarget(section, section));
    // Section besar kadang dipecah menjadi sub-section ber-`id` agar lebih mudah
    // diisi satu per satu. Pemecahan itu meninggalkan konten milik section induk
    // (mis. judul + paragraf pengantar) di luar sub-section mana pun — contohnya
    // blok "Hadiah Pernikahan". Pertahankan section induk (ditandai dengan
    // `data-bydreamy-subsection` pada sub-section-nya) supaya konten itu tetap
    // bisa diedit tanpa terduplikasi.
    sections = sections.flatMap((section) => {
      const nestedSections = Array.from(section.querySelectorAll<HTMLElement>('[id]')).filter((candidate) => {
        if (!isSection(candidate) || isHiddenTarget(candidate, section)) return false;
        const hasVisibleHeading = Array.from(candidate.querySelectorAll('.elementor-heading-title')).some(
          (heading) => !isHiddenTarget(heading, candidate),
        );
        if (!hasVisibleHeading) return false;

        let ancestor = candidate.parentElement;
        while (ancestor && ancestor !== section) {
          if (isSection(ancestor) && ancestor.hasAttribute('id')) return false;
          ancestor = ancestor.parentElement;
        }
        return true;
      });
      if (nestedSections.length <= 1) return [section];
      const hasOwnWidget = Array.from(section.querySelectorAll('[data-widget_type]')).some(
        (widget) => !nestedSections.some((nested) => nested.contains(widget)),
      );
      if (!hasOwnWidget) return nestedSections;
      nestedSections.forEach((nested) => nested.setAttribute('data-bydreamy-subsection', ''));
      return [section, ...nestedSections];
    });

    const parsed = sections.map((section, index) => {
      const content = visibleSectionContent(section);
      const orderOf = new Map<Element, number>();
      Array.from(content.querySelectorAll('*')).forEach((element, order) => orderOf.set(element, order));
      const collected: CollectedText[] = [];
      content.querySelectorAll('.elementor-heading-title').forEach((heading) => {
        const holder = heading.closest('[data-id]');
        const id = holder?.getAttribute('data-id') || '';
        if (!id) return;
        collected.push({
          element: heading,
          heading: {
            id,
            tag: heading.tagName.toLowerCase(),
            text: cleanText(heading.textContent).slice(0, 120),
          },
        });
      });
      appendEditableTextTargets(content, collected);
      // Susun mengikuti urutan tampil di halaman supaya pengisian lebih mudah diikuti.
      collected.sort((left, right) => (orderOf.get(left.element) ?? 0) - (orderOf.get(right.element) ?? 0));
      const headings = collected.map((item) => item.heading);

      const firstHeading = headings[0]?.text;
      const widget = content.querySelector('[data-widget_type]')?.getAttribute('data-widget_type') || '';
      const anchor = section.getAttribute('id') || '';
      const sectionLabel =
        section === coverVisual
          ? 'Cover Visual'
          : section === header
            ? coverVisual
              ? 'Panel Pembuka'
              : 'Cover Pembuka'
            : firstHeading || widgetLabel(widget) || `Section ${index + 1}`;
            const sectionHeadings = /wedding gift/i.test(sectionLabel)
              ? groupWeddingGiftHeadings(section, headings)
              : headings;
      const isCover =
        anchor === 'header' ||
        fixedCoverSections.some((fixedSection) => fixedSection === section) ||
        (index === 0 && headings.some((heading) => /the wedding of/i.test(heading.text)));
      const isCouple =
        anchor === 'couple' || headings.some((heading) => /bride\s*&\s*groom/i.test(heading.text));
      const isGallery =
        anchor === 'gallery' ||
        Boolean(content.querySelector('.e-gallery, .elementor-gallery')) ||
        headings.some((heading) => /our moment/i.test(heading.text));

      const elementIds = new Set<string>();
      const sectionId = content.getAttribute('data-id');
      if (sectionId) elementIds.add(sectionId);
      content.querySelectorAll('[data-id]').forEach((element) => {
        const id = element.getAttribute('data-id');
        if (id) elementIds.add(id);
      });

      // Foto konten (cover, pengantin, galeri) + background CSS yang menempel
      // pada element di section ini, supaya foto cover tidak "hilang" di tab aset.
      const htmlImages = collectPageImages(content.outerHTML);
      const cssBackgrounds = collectCssBackgrounds(cssText, elementIds);
      const images = labelImages(
        content,
        index,
        sectionLabel,
        isCover,
        isCouple,
        isGallery,
        mergePageImageGroups(htmlImages, cssBackgrounds),
      );

      const { videos, audios } = collectSectionMedia(content.outerHTML);
      const labeledVideos = videos.map((group, videoIndex) => ({
        ...group,
        role: 'video' as const,
        label:
          group.label === 'Video Background'
            ? 'Video Background'
            : isGallery
              ? videos.length > 1
                ? `Video Galeri ${videoIndex + 1}`
                : 'Video Galeri'
              : group.label || 'Video Section',
      }));
      const labeledAudios = audios.map((group, audioIndex) => ({
        ...group,
        role: 'music' as const,
        label: audios.length > 1 ? `Musik ${audioIndex + 1}` : 'Musik Undangan',
      }));
      const countdowns = new Map<string, SectionCountdown>();
      content.querySelectorAll<HTMLElement>('.elementor-countdown-wrapper[data-date]').forEach((wrapper) => {
        const widget = wrapper.closest<HTMLElement>('[data-widget_type][data-id]');
        const id = widget?.getAttribute('data-id');
        const timestamp = Number(wrapper.getAttribute('data-date'));
        if (id && Number.isFinite(timestamp)) countdowns.set(id, { id, timestamp });
      });

      return {
        id: section.getAttribute('data-id') || `section-${index}`,
        label: sectionLabel,
        headings: sectionHeadings,
        media: [...images, ...labeledVideos, ...labeledAudios],
        links: collectSectionLinks(content, sectionLabel),
        countdowns: Array.from(countdowns.values()),
      };
    });

    // Beri nomor kalau ada beberapa section dengan judul sama supaya tidak tertukar.
    const seen = new Map<string, number>();
    return parsed.map((info) => {
      const key = info.label || 'Section';
      const count = (seen.get(key) || 0) + 1;
      seen.set(key, count);
      return count > 1 ? { ...info, label: `${key} (${count})` } : info;
    });
  } catch {
    return [];
  }
}
