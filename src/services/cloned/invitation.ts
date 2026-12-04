import {
  fetchGuestbook,
  hasGuestbookBackend,
  mergeGuestbookEntry,
  submitGuestbook,
  subscribeGuestbook,
  type GuestbookEntry,
} from '../guestbook';
import { checkInQrDataUrl, checkInUrl, downloadDataUrl, safeFileName } from '../../utils/qr';
import type { ClonedPageContext } from './types';

type OpenMessage = (title: string, message: string) => void;

interface StoredWish {
  name: string;
  message: string;
  attendance?: string;
  date: string;
}

const wishesKey = (pageId: number) => `bydreamy.guestbook.${pageId}`;
const checkinKey = (pageId: number) => `bydreamy.checkin.${pageId}`;
const MAX_LOCAL = 100;

interface StoredCheckin {
  token: string;
  name: string;
}

/** QR tamu disimpan di perangkatnya sendiri supaya bisa dibuka lagi nanti. */
function readStoredCheckin(pageId: number): StoredCheckin | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(checkinKey(pageId)) || 'null') as StoredCheckin | null;
    if (!raw || typeof raw.token !== 'string' || !/^[0-9a-f-]{36}$/i.test(raw.token)) return null;
    return { token: raw.token.toLowerCase(), name: raw.name || 'Tamu Undangan' };
  } catch {
    return null;
  }
}

function saveCheckin(pageId: number, token: string, name: string): void {
  try {
    window.localStorage.setItem(checkinKey(pageId), JSON.stringify({ token, name }));
  } catch {
    /* ignore quota errors */
  }
}

/**
 * Ucapan lama (sebelum ada backend) masih tersimpan di localStorage. Dipakai
 * sebagai fallback saat Supabase tidak dikonfigurasi atau sedang tidak bisa
 * dihubungi, supaya buku tamu tidak tampil kosong.
 */
function readLocalWishes(pageId: number): GuestbookEntry[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(wishesKey(pageId)) || '[]') as StoredWish[];
    return raw.slice(0, MAX_LOCAL).map((wish, index) => ({
      id: -(index + 1),
      pageId,
      name: wish.name || 'Tamu Undangan',
      message: wish.message || '',
      attendance: wish.attendance || '',
      createdAt: wish.date || new Date().toISOString(),
    }));
  } catch {
    return [];
  }
}

function normalizeAttendance(value: string): string {
  const text = value.trim();
  if (!text) return '';
  if (/tidak|belum|ragu/i.test(text)) return 'Tidak Hadir';
  if (/hadir/i.test(text)) return 'Hadir';
  return '';
}

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

/** Render ucapan dengan textContent, bukan innerHTML, karena isinya dari tamu. */
function renderWishes(container: HTMLElement, entries: GuestbookEntry[], note?: string) {
  container.replaceChildren();

  if (note) {
    const meta = document.createElement('p');
    meta.className = 'bydreamy-wishes__note';
    meta.textContent = note;
    container.append(meta);
  }

  if (!entries.length) {
    const empty = document.createElement('p');
    empty.className = 'bydreamy-wishes__empty';
    empty.textContent = 'Belum ada ucapan. Jadilah tamu pertama yang memberi doa dan restu.';
    container.append(empty);
    return;
  }

  const list = document.createElement('div');
  list.className = 'bydreamy-wishes';

  entries.forEach((entry) => {
    const item = document.createElement('div');
    item.className = 'bydreamy-wish';

    const head = document.createElement('div');
    head.className = 'bydreamy-wish__head';

    const name = document.createElement('strong');
    name.textContent = entry.name || 'Tamu Undangan';
    head.append(name);

    if (entry.attendance) {
      const badge = document.createElement('span');
      badge.className = `bydreamy-wish__badge ${entry.attendance === 'Hadir' ? 'is-present' : 'is-absent'}`;
      badge.textContent = entry.attendance;
      head.append(badge);
    }

    const message = document.createElement('p');
    message.textContent = entry.message;

    item.append(head, message);

    const when = formatWhen(entry.createdAt);
    if (when) {
      const time = document.createElement('small');
      time.textContent = when;
      item.append(time);
    }

    list.append(item);
  });

  container.append(list);
  container.scrollTop = 0;
}

/** Panel QR pribadi ditambahkan ke undangan setelah RSVP berhasil dikirim. */
async function renderCheckinPanel(root: HTMLElement, token: string, name: string): Promise<void> {
  const form = root.querySelector<HTMLFormElement>('form.elementor-form');
  const host =
    form?.parentElement ?? root.querySelector<HTMLElement>('#realtime-comments')?.parentElement ?? root;

  let panel = root.querySelector<HTMLElement>('.bydreamy-checkin-qr');
  if (!panel) {
    panel = document.createElement('aside');
    panel.className = 'bydreamy-checkin-qr';
    host.appendChild(panel);
  }
  panel.replaceChildren();

  const eyebrow = document.createElement('p');
  eyebrow.className = 'bydreamy-checkin-qr__eyebrow';
  eyebrow.textContent = 'Tiket Check-In Kamu';

  const title = document.createElement('h3');
  title.textContent = 'Simpan QR pribadi kamu';

  const note = document.createElement('p');
  note.textContent = `Halo ${name}, tunjukkan QR ini saat check-in di acara. QR hanya berlaku untuk kamu.`;

  const image = document.createElement('img');
  image.alt = `QR check-in untuk ${name}`;

  const tokenLine = document.createElement('p');
  tokenLine.className = 'bydreamy-checkin-qr__token';
  tokenLine.textContent = token;

  const download = document.createElement('button');
  download.type = 'button';
  download.className = 'bydreamy-checkin-qr__download';
  download.textContent = 'Unduh QR';
  download.addEventListener('click', () => {
    void checkInQrDataUrl(token)
      .then((url) => downloadDataUrl(url, `qr-check-in-${safeFileName(name)}.png`))
      .catch(() => undefined);
  });

  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'bydreamy-checkin-qr__copy';
  copy.textContent = 'Salin Tautan';
  copy.addEventListener('click', () => {
    if (!navigator.clipboard) {
      tokenLine.textContent = checkInUrl(token);
      return;
    }
    void navigator.clipboard
      .writeText(checkInUrl(token))
      .catch(() => {
        tokenLine.textContent = checkInUrl(token);
      });
  });

  const actions = document.createElement('div');
  actions.className = 'bydreamy-checkin-qr__actions';
  actions.append(download, copy);

  panel.append(eyebrow, title, note, image, tokenLine, actions);

  try {
    image.src = await checkInQrDataUrl(token, 400);
  } catch {
    image.remove();
  }
}

function showSuccess(root: HTMLElement, openMessage: OpenMessage, name: string) {
  const success = root.querySelector<HTMLElement>('.custom-sucess-message');
  if (success) {
    success.hidden = false;
    success.style.display = 'block';
    window.setTimeout(() => {
      success.style.display = '';
      success.hidden = true;
    }, 2200);
    return;
  }
  openMessage('RSVP terkirim', `Terima kasih ${name}, konfirmasi dan ucapan kamu sudah tersimpan.`);
}

export function initInvitation({ page, root, cleanups }: ClonedPageContext, openMessage: OpenMessage) {
  const coverButton = root.querySelector<HTMLElement>('#tombol-buka');
  const audio = root.querySelector<HTMLAudioElement>('audio#song, audio');
  let invitationOpened = false;

  const successMessage = root.querySelector<HTMLElement>('.custom-sucess-message');
  if (successMessage) {
    const previousHidden = successMessage.hidden;
    const previousRole = successMessage.getAttribute('role');
    const previousLive = successMessage.getAttribute('aria-live');
    successMessage.hidden = true;
    successMessage.setAttribute('role', 'status');
    successMessage.setAttribute('aria-live', 'polite');
    cleanups.push(() => {
      successMessage.hidden = previousHidden;
      if (previousRole === null) successMessage.removeAttribute('role');
      else successMessage.setAttribute('role', previousRole);
      if (previousLive === null) successMessage.removeAttribute('aria-live');
      else successMessage.setAttribute('aria-live', previousLive);
    });
  }

  // Skrip bawaan template menyalakan musik saat DOM ready atau saat tab aktif
  // kembali. Tahan sampai sampul dibuka agar undangan tidak bersuara sendiri.
  if (audio && coverButton) {
    audio.pause();
    (window as unknown as { settingAutoplay?: boolean }).settingAutoplay = false;
    const blockEarlyPlay = () => {
      if (!invitationOpened) audio.pause();
    };
    audio.addEventListener('play', blockEarlyPlay);
    cleanups.push(() => audio.removeEventListener('play', blockEarlyPlay));

    // Handler inline template ikut memutar audio pada klik yang sama, jadi
    // tandai sampul sudah dibuka sejak fase capture.
    const markOpened = () => {
      invitationOpened = true;
    };
    coverButton.addEventListener('click', markOpened, true);
    cleanups.push(() => coverButton.removeEventListener('click', markOpened, true));
  }

  const openCover = (event: Event) => {
    event.preventDefault();
    const header = root.querySelector<HTMLElement>('#header');
    if (header) header.style.display = 'none';
    root.querySelectorAll<HTMLElement>('.layercover').forEach((element) => {
      element.style.display = 'none';
    });
    root.querySelectorAll<HTMLElement>('.home-title, .invitation-menu').forEach((element) => {
      element.style.display = 'flex';
    });
    document.body.style.overflowY = 'unset';
    document.body.style.overflow = '';
    window.onscroll = null;
    audio?.play().catch(() => undefined);
  };

  if (coverButton) {
    coverButton.addEventListener('click', openCover);
    cleanups.push(() => coverButton.removeEventListener('click', openCover));
  }

  // Music control fallback (the original script normally handles this).
  const audioButton = root.querySelector<HTMLElement>('#btn-audio');
  // Widget audio bawaan template (mis. #audio-container) sudah punya handler
  // play/pause sendiri. Handler itu ada di dalam #btn-audio, jadi klik ikon
  // menggelembung ke #btn-audio juga; kalau kita ikut toggle di sini, satu klik
  // pause lalu langsung play lagi sehingga kontrol suara terasa mati.
  if (audioButton && !audioButton.querySelector('#audio-container')) {
    const toggleAudio = () => {
      const audio = root.querySelector<HTMLAudioElement>('audio#song, audio');
      if (!audio) return;
      if (audio.paused) audio.play().catch(() => undefined);
      else audio.pause();
    };
    audioButton.addEventListener('click', toggleAudio);
    cleanups.push(() => audioButton.removeEventListener('click', toggleAudio));
  }

  const comments = root.querySelector<HTMLElement>('#realtime-comments');
  let entries: GuestbookEntry[] = [];

  if (comments) {
    const local = readLocalWishes(page.id);
    comments.textContent = hasGuestbookBackend ? 'Memuat ucapan…' : '';
    if (!hasGuestbookBackend) {
      renderWishes(comments, local);
    } else {
      // Dengarkan lebih dulu supaya ucapan yang masuk saat fetch tidak terlewat.
      const unsubscribe = subscribeGuestbook(page.id, (entry) => {
        entries = mergeGuestbookEntry(entries, entry);
        if (root.contains(comments)) renderWishes(comments, entries);
      });
      cleanups.push(unsubscribe);

      fetchGuestbook(page.id)
        .then((rows) => {
          entries = rows;
          if (!rows.length && local.length) {
            renderWishes(comments, local, 'Ucapan tersimpan di perangkat ini belum terkirim ke server.');
            return;
          }
          renderWishes(comments, rows);
        })
        .catch(() => {
          renderWishes(
            comments,
            local,
            local.length ? 'Server tidak bisa dihubungi. Menampilkan ucapan yang tersimpan di perangkat ini.' : undefined,
          );
        });
    }
  }

  const savedCheckin = hasGuestbookBackend ? readStoredCheckin(page.id) : null;
  if (savedCheckin) {
    void renderCheckinPanel(root, savedCheckin.token, savedCheckin.name);
  }

  const forms = Array.from(root.querySelectorAll<HTMLFormElement>('form.elementor-form'));

  /**
   * Template demo membawa skrip WordPress yang menempelkan handler klik pada
   * tombol submit untuk menampilkan "Maaf, halaman ini hanya untuk demo!" dan
   * membatalkan submit. Handler itu berjalan di fase bubble pada tombol, jadi
   * hentikan klik di fase capture pada form agar submit tetap berjalan.
   */
  const guardDemoSubmit = (event: Event) => {
    const form = event.currentTarget as HTMLFormElement;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const control = target.closest<HTMLElement>(
      'button[type="submit"], input[type="submit"], #submit-formRSVP, #symbutton[type="submit"]',
    );
    if (control && form.contains(control)) event.stopPropagation();
  };
  forms.forEach((form) => form.addEventListener('click', guardDemoSubmit, true));
  cleanups.push(() => forms.forEach((form) => form.removeEventListener('click', guardDemoSubmit, true)));

  const onSubmit = async (event: Event) => {
    const form = event.target as HTMLFormElement;
    event.preventDefault();
    event.stopImmediatePropagation();

    const data = new FormData(form);
    const name =
      ((data.get('form_fields[form_namalengkap]') as string) ||
        (data.get('form_fields[nama]') as string) ||
        (data.get('wdp-form-nama') as string) ||
        '').trim() || 'Tamu Undangan';
    const message = (
      (data.get('form_fields[form_ucapan]') as string) ||
      (data.get('wdp-form-pesan') as string) ||
      ''
    ).trim();
    const attendance = normalizeAttendance(
      (data.get('form_fields[form_konfkehadiran]') as string) || (data.get('form_fields[kehadiran]') as string) || '',
    );

    if (name === 'Tamu Undangan' && !form.checkValidity()) {
      form.reportValidity();
      return;
    }

    // Tanpa backend, pertahankan perilaku lama: simpan di perangkat tamu.
    if (!hasGuestbookBackend) {
      try {
        const stored = readLocalWishes(page.id).map((wish) => ({
          name: wish.name,
          message: wish.message,
          attendance: wish.attendance,
          date: wish.createdAt,
        }));
        stored.unshift({ name, message: message || 'Terima kasih atas undangannya.', attendance, date: new Date().toISOString() });
        window.localStorage.setItem(wishesKey(page.id), JSON.stringify(stored.slice(0, MAX_LOCAL)));
        if (comments) renderWishes(comments, readLocalWishes(page.id));
      } catch {
        /* ignore quota errors */
      }
      form.reset();
      showSuccess(root, openMessage, name);
      return;
    }

    const submitButton =
      form.querySelector<HTMLButtonElement>('button[type="submit"]') ||
      form.querySelector<HTMLInputElement>('input[type="submit"]');
    const originalHtml = submitButton?.innerHTML;
    const originalValue = submitButton instanceof HTMLInputElement ? submitButton.value : '';
    if (submitButton) {
      submitButton.disabled = true;
      if (submitButton instanceof HTMLInputElement) submitButton.value = 'Mengirim…';
      else submitButton.textContent = 'Mengirim…';
    }

    try {
      const entry = await submitGuestbook({
        pageId: page.id,
        name,
        message: message || 'Terima kasih atas undangannya.',
        attendance,
      });
      entries = mergeGuestbookEntry(entries, entry);
      if (comments) renderWishes(comments, entries);
      if (entry.checkinToken) {
        saveCheckin(page.id, entry.checkinToken, name);
        void renderCheckinPanel(root, entry.checkinToken, name);
      }
      form.reset();
      showSuccess(root, openMessage, name);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      const duplicate = /baru saja dikirim/i.test(detail);
      openMessage(
        duplicate ? 'Ucapan sudah terkirim' : 'Ucapan belum terkirim',
        duplicate
          ? 'Ucapan yang sama baru saja masuk. Tunggu sebentar sebelum mengirim lagi.'
          : 'Koneksi ke server terputus. Isian kamu masih ada — periksa jaringan lalu tekan kirim lagi.',
      );
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        if (submitButton instanceof HTMLInputElement) submitButton.value = originalValue;
        else if (originalHtml !== undefined) submitButton.innerHTML = originalHtml;
      }
    }
  };
  forms.forEach((form) => form.addEventListener('submit', onSubmit, true));
  cleanups.push(() => forms.forEach((form) => form.removeEventListener('submit', onSubmit, true)));
}
