import { parseVideoLink } from '../../utils/mediaLink';
import { countdownTimestampFromDateText } from '../../utils/countdown';
import { decodeSettings } from './settings';
import type { ClonedPageContext } from './types';

function initGalleries({ root, cleanups }: ClonedPageContext) {
  root.querySelectorAll<HTMLElement>('.e-gallery-image[data-thumbnail]').forEach((image) => {
    const thumb = image.getAttribute('data-thumbnail');
    if (thumb) image.style.backgroundImage = `url("${thumb}")`;
  });

  root.querySelectorAll<HTMLElement>('.elementor-gallery__container:not(.e-gallery-container)').forEach((container) => {
    const addedGridClass = !container.classList.contains('bydreamy-gallery-grid');
    const allItems = Array.from(container.querySelectorAll<HTMLElement>('.e-gallery-item'));
    const items = allItems.filter((item) => {
      const style = getComputedStyle(item);
      // Widget galeri dapat mewarisi `visibility: hidden` sementara menunggu
      // animasi Elementor. Itu bukan tanda gambar telah dihapus.
      return style.display !== 'none';
    });
    if (!items.length) {
      const previousDisplay = container.style.display;
      container.style.display = 'none';
      cleanups.push(() => {
        container.style.display = previousDisplay;
      });
      return;
    }

    container.classList.add('bydreamy-gallery-grid');
    const ratios = new Map<HTMLElement, number>();
    const previousStyles = items.map((item) => ({
      item,
      ratio: item.style.getPropertyValue('--bydreamy-gallery-item-ratio'),
      ratioPriority: item.style.getPropertyPriority('--bydreamy-gallery-item-ratio'),
      rowEnd: item.style.gridRowEnd,
    }));

    const updateRows = () => {
      const containerStyle = getComputedStyle(container);
      const rowHeight = Number.parseFloat(containerStyle.gridAutoRows) || 4;
      const rowGap = Number.parseFloat(containerStyle.rowGap) || 0;

      items.forEach((item) => {
        const ratio = ratios.get(item) || 4 / 5;
        const tileWidth = item.getBoundingClientRect().width;
        if (!tileWidth) return;
        const rowSpan = Math.max(1, Math.ceil((tileWidth / ratio + rowGap) / (rowHeight + rowGap)));
        item.style.gridRowEnd = `span ${rowSpan}`;
      });
    };

    items.forEach((item) => {
      const image = item.querySelector<HTMLElement>('.e-gallery-image[data-width][data-height]');
      const width = Number(image?.dataset.width);
      const height = Number(image?.dataset.height);
      if (width > 0 && height > 0) {
        ratios.set(item, width / height);
        item.style.setProperty('--bydreamy-gallery-item-ratio', `${width} / ${height}`);
      }

      const thumbnail = image?.dataset.thumbnail;
      if (!thumbnail) return;

      const loadedImage = new Image();
      let active = true;
      loadedImage.decoding = 'async';
      loadedImage.onload = () => {
        if (!active || !loadedImage.naturalWidth || !loadedImage.naturalHeight) return;
        ratios.set(item, loadedImage.naturalWidth / loadedImage.naturalHeight);
        item.style.setProperty(
          '--bydreamy-gallery-item-ratio',
          `${loadedImage.naturalWidth} / ${loadedImage.naturalHeight}`,
        );
        updateRows();
      };
      loadedImage.src = thumbnail;
      cleanups.push(() => {
        active = false;
        loadedImage.onload = null;
        loadedImage.onerror = null;
      });
    });

    updateRows();
    const resizeObserver = new ResizeObserver(updateRows);
    resizeObserver.observe(container);
    cleanups.push(() => {
      resizeObserver.disconnect();
      previousStyles.forEach(({ item, ratio, ratioPriority, rowEnd }) => {
        if (ratio) item.style.setProperty('--bydreamy-gallery-item-ratio', ratio, ratioPriority);
        else item.style.removeProperty('--bydreamy-gallery-item-ratio');
        item.style.gridRowEnd = rowEnd;
      });
    });
    if (addedGridClass) cleanups.push(() => container.classList.remove('bydreamy-gallery-grid'));
  });

  root.querySelectorAll<HTMLImageElement>('img[data-src]').forEach((image) => {
    if (!image.src && image.dataset.src) image.src = image.dataset.src;
  });
}

/** Restore Elementor background slides from its data-settings markup. */
function initBackgroundSlideshows({ root, cleanups }: ClonedPageContext) {
  root.querySelectorAll<HTMLElement>('[data-settings]').forEach((element) => {
    const settings = decodeSettings(element.getAttribute('data-settings'));
    if (settings.background_background !== 'slideshow') return;

    const gallery = Array.isArray(settings.background_slideshow_gallery)
      ? (settings.background_slideshow_gallery as Array<{ url?: string }>)
      : [];
    const urls = gallery.map((item) => String(item?.url || '')).filter(Boolean);
    if (!urls.length || element.querySelector(':scope > .elementor-background-slideshow')) return;

    const fade = Number(settings.background_slideshow_transition_duration) || 1500;
    const duration = Math.max(1000, Number(settings.background_slideshow_slide_duration) || 3000);
    const requestedTransition = String(settings.background_slideshow_slide_transition || 'fade');
    const transitions = ['fade', 'slide_left', 'slide_right', 'slide_up', 'slide_down', 'zoom_in', 'zoom_out'];
    const transition = transitions.includes(requestedTransition) ? requestedTransition : 'fade';
    const loop = settings.background_slideshow_loop !== 'no' && settings.background_slideshow_loop !== false;

    const wrapper = document.createElement('div');
    wrapper.className = 'elementor-background-slideshow bydreamy-bg-slideshow';
    wrapper.dataset.transition = transition;
    wrapper.style.setProperty('--bydreamy-bg-fade', `${fade}ms`);

    urls.forEach((url, index) => {
      const slide = document.createElement('div');
      slide.className = 'elementor-background-slideshow__slide__image bydreamy-bg-slide';
      slide.style.backgroundImage = `url("${url}")`;
      if (index === 0) slide.classList.add('is-active');
      wrapper.appendChild(slide);
    });
    element.insertBefore(wrapper, element.firstChild);

    const slides = Array.from(wrapper.children) as HTMLElement[];
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let active = 0;
    let interval: number | undefined;
    const stop = () => {
      if (!interval) return;
      window.clearInterval(interval);
      interval = undefined;
    };
    const start = () => {
      if (slides.length < 2 || motionPreference.matches || interval) return;
      interval = window.setInterval(() => {
        if (!loop && active === slides.length - 1) {
          stop();
          return;
        }
        slides[active].classList.remove('is-active');
        active = (active + 1) % slides.length;
        slides[active].classList.add('is-active');
      }, duration);
    };
    const onMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) stop();
      else start();
    };

    start();
    motionPreference.addEventListener('change', onMotionChange);
    cleanups.push(() => {
      stop();
      motionPreference.removeEventListener('change', onMotionChange);
      wrapper.remove();
    });
  });
}

function initCountdown({ page, root, cleanups }: ClonedPageContext) {
  const countdowns = Array.from(root.querySelectorAll<HTMLElement>('.elementor-countdown-wrapper[data-date]'));
  const homeDate = Array.from(root.querySelectorAll<HTMLElement>('#home .elementor-heading-title'))
    .map((heading) => heading.textContent?.trim() || '')
    .find((text) => countdowns.some((wrapper) => countdownTimestampFromDateText(text, Number(wrapper.dataset.date)) !== null));

  if (homeDate) {
    countdowns.forEach((wrapper) => {
      const widgetId = wrapper.closest<HTMLElement>('[data-id]')?.dataset.id;
      if (!widgetId || page.textOverrides?.[`countdown::${widgetId}`]) return;
      const previous = wrapper.getAttribute('data-date');
      const timestamp = countdownTimestampFromDateText(homeDate, Number(previous));
      if (timestamp === null) return;
      wrapper.setAttribute('data-date', String(timestamp));
      cleanups.push(() => {
        if (!wrapper.isConnected) return;
        if (previous === null) wrapper.removeAttribute('data-date');
        else wrapper.setAttribute('data-date', previous);
      });
    });
  }

  const tick = () => {
    countdowns.forEach((wrapper) => {
      const target = Number(wrapper.getAttribute('data-date')) * 1000;
      const diff = Math.max(0, target - Date.now());
      const set = (selector: string, value: number) => {
        const element = wrapper.querySelector(selector);
        if (element) element.textContent = String(value).padStart(2, '0');
      };
      set('.elementor-countdown-days', Math.floor(diff / 86400000));
      set('.elementor-countdown-hours', Math.floor((diff / 3600000) % 24));
      set('.elementor-countdown-minutes', Math.floor((diff / 60000) % 60));
      set('.elementor-countdown-seconds', Math.floor((diff / 1000) % 60));
    });
  };

  if (countdowns.length) {
    tick();
    const interval = window.setInterval(tick, 1000);
    cleanups.push(() => window.clearInterval(interval));
  }
}

function initSwipers({ root, cleanups }: ClonedPageContext) {
  const SwiperCtor = (window as unknown as { Swiper?: new (element: Element, options: unknown) => unknown }).Swiper;
  const instances: Array<{ destroy?: (a?: boolean, b?: boolean) => void }> = [];
  if (SwiperCtor) {
    root.querySelectorAll<HTMLElement>('.swiper').forEach((swiperElement) => {
      if (swiperElement.classList.contains('swiper-initialized')) return;
      if (!swiperElement.querySelector('.swiper-wrapper')) return;

      const owner = swiperElement.closest('[data-settings]') || swiperElement;
      const settings = decodeSettings(owner.getAttribute('data-settings'));
      const slides = swiperElement.querySelectorAll('.swiper-slide').length;
      const perView = Number(settings.slides_per_view || 1);
      const container = swiperElement.closest('.elementor-widget-container') || swiperElement.parentElement;
      const nextEl = container?.querySelector('.elementor-swiper-button-next');
      const prevEl = container?.querySelector('.elementor-swiper-button-prev');
      const paginationEl = container?.querySelector('.swiper-pagination');
      const autoplay = settings.autoplay === 'yes' || settings.autoplay === true;

      const options: Record<string, unknown> = {
        slidesPerView: Math.min(perView, Math.max(1, slides)),
        spaceBetween: Number(settings.space_between || 0),
        speed: Number(settings.speed || 600),
        loop: slides > perView + 1,
        grabCursor: true,
        watchOverflow: true,
        navigation: nextEl && prevEl ? { nextEl, prevEl } : undefined,
        pagination: paginationEl ? { el: paginationEl, clickable: true } : undefined,
        autoplay: autoplay ? { delay: Number(settings.autoplay_speed || 5000), disableOnInteraction: false } : false,
        breakpoints:
          perView > 1
            ? {
                0: { slidesPerView: 1 },
                768: { slidesPerView: Math.min(2, perView) },
                1025: { slidesPerView: perView },
              }
            : undefined,
      };

      try {
        instances.push(new SwiperCtor(swiperElement, options) as { destroy?: () => void });
      } catch {
        /* ignore malformed sliders */
      }
    });
  }
  cleanups.push(() => instances.forEach((instance) => instance.destroy?.(true, true)));
}

/**
 * Elementor hanya menaruh `<div class="elementor-video">` kosong di markup;
 * iframe YouTube/Vimeo dibuat oleh JavaScript aslinya. Di clone ini kita
 * membuat pemutar sendiri supaya video section benar-benar tampil dan bisa
 * diganti dari editor.
 */
function initVideoWidgets({ root, cleanups }: ClonedPageContext) {
  root.querySelectorAll<HTMLElement>('.elementor-widget-video').forEach((widget) => {
    const holder = widget.querySelector<HTMLElement>('.elementor-video');
    if (!holder || holder.querySelector('iframe, video')) return;

    const settings = decodeSettings(widget.getAttribute('data-settings'));
    const url = String(
      settings.youtube_url || settings.vimeo_url || settings.hosted_url || settings.external_url || '',
    ).trim();
    if (!url) return;

    const link = parseVideoLink(url);
    if (!link) return;

    const autoplay = settings.autoplay === 'yes';
    const loop = settings.loop === 'yes';
    const mute = settings.mute === 'yes';
    const controls = settings.controls !== 'no';
    const overlay = widget.querySelector<HTMLElement>('.elementor-custom-embed-image-overlay');

    if (overlay && autoplay) overlay.style.display = 'none';

    if (link.provider === 'file') {
      const video = document.createElement('video');
      video.className = 'bydreamy-video-file';
      video.src = link.embedUrl;
      video.controls = controls;
      video.playsInline = true;
      video.autoplay = autoplay;
      video.muted = mute || autoplay;
      video.loop = loop;
      holder.appendChild(video);
      if (autoplay) video.play().catch(() => undefined);
      cleanups.push(() => video.remove());
      return;
    }

    const params = new URLSearchParams();
    if (autoplay) params.set('autoplay', '1');
    if (mute || autoplay) params.set(link.provider === 'vimeo' ? 'muted' : 'mute', '1');
    if (loop) {
      params.set('loop', '1');
      if (link.provider === 'youtube') {
        params.set('playlist', link.embedUrl.split('/').pop() || '');
      }
    }
    params.set('controls', controls ? '1' : '0');
    params.set('playsinline', '1');
    if (link.provider === 'youtube') {
      params.set('rel', '0');
    }

    const stage = document.createElement(link.provider === 'youtube' ? 'div' : 'div');
    stage.className = 'bydreamy-video-stage';

    if (link.provider === 'youtube' && link.thumbnail) {
      const poster = document.createElement('img');
      poster.className = 'bydreamy-video-poster';
      poster.src = link.thumbnail;
      poster.alt = '';
      poster.loading = 'lazy';
      stage.appendChild(poster);
    }

    const playButton = document.createElement('button');
    playButton.type = 'button';
    playButton.className = 'bydreamy-video-play';
    playButton.setAttribute('aria-label', 'Putar video');
    playButton.innerHTML = '<span aria-hidden="true">&#9654;</span>';

    playButton.addEventListener('click', () => {
      stage.replaceChildren();

      const fallback = document.createElement('a');
      fallback.className = 'bydreamy-video-fallback';
      fallback.href = url;
      fallback.target = '_blank';
      fallback.rel = 'noopener noreferrer';
      fallback.textContent = 'Buka video di YouTube';
      stage.appendChild(fallback);

      const iframe = document.createElement('iframe');
      iframe.className = 'bydreamy-video-embed';
      iframe.src = `${link.embedUrl}?${params.toString()}`;
      iframe.title = 'Video undangan';
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.loading = 'eager';
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.allowFullscreen = true;
      stage.appendChild(iframe);

      cleanups.push(() => iframe.remove());
    });

    stage.appendChild(playButton);
    holder.appendChild(stage);
    cleanups.push(() => stage.remove());

    if (overlay) {
      if (autoplay) {
        overlay.style.display = 'none';
      } else {
        const reveal = () => {
          overlay.style.display = 'none';
        };
        overlay.addEventListener('click', reveal);
        cleanups.push(() => overlay.removeEventListener('click', reveal));
      }
    }
  });
}

export function initMedia(context: ClonedPageContext) {
  initGalleries(context);
  initBackgroundSlideshows(context);
  initCountdown(context);
  initSwipers(context);
  initVideoWidgets(context);
}
