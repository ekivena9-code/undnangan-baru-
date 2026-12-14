import { Clock, Eye, EyeOff, Image as ImageIcon, Link2, Plus, RotateCcw, Trash2, Type } from 'lucide-react';
import { useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { MediaRecord } from '../../../data/types';
import { uploadImageToMedia, uploadMediaToMedia } from '../../../services/store';
import { HIDDEN_IMAGE_VALUE, resolveImageOverrides } from '../../../utils/imageOverrides';
import { COUNTDOWN_TIME_ZONE, countdownInputValue, countdownTimestamp } from '../../../utils/countdown';
import { mediaFontFamily, mediaFontFamilyName } from '../../../utils/mediaFont';
import type { PageImageGroup } from '../../../utils/pageAssets';
import { MediaPicker } from '../../ui';
import { SectionImages } from './SectionImages';
import type { SectionHeading, SectionInfo } from './types';

interface SectionsTabProps {
  sections: SectionInfo[];
  isNew: boolean;
  hidden: string[];
  setHidden: Dispatch<SetStateAction<string[]>>;
  overrides: Record<string, string>;
  setOverrides: Dispatch<SetStateAction<Record<string, string>>>;
  fontOverrides: Record<string, string>;
  setFontOverrides: Dispatch<SetStateAction<Record<string, string>>>;
  linkOverrides: Record<string, string>;
  setLinkOverrides: Dispatch<SetStateAction<Record<string, string>>>;
  media: MediaRecord[];
  imageOverrides: Record<string, string>;
  setImageOverrides: Dispatch<SetStateAction<Record<string, string>>>;
  uploadPageId?: number;
}

const HIDDEN_PREFIX = 'hidden::';
const CUSTOM_PREFIX = 'custom::';
const GIFT_ACCOUNT_PREFIX = 'gift-account::';
const COUNTDOWN_PREFIX = 'countdown::';
const HEADING_GROUP_ORDER = ['gift-accounts', 'gift-confirmation', 'gift-delivery', 'gift-recommendations'];

interface GiftAccount {
  id: string;
  bank: string;
  number: string;
  holder: string;
}

function parseGiftAccount(id: string, value: string): GiftAccount {
  try {
    const parsed = JSON.parse(value) as Partial<GiftAccount>;
    return {
      id,
      bank: typeof parsed.bank === 'string' ? parsed.bank : '',
      number: typeof parsed.number === 'string' ? parsed.number : '',
      holder: typeof parsed.holder === 'string' ? parsed.holder : '',
    };
  } catch {
    return { id, bank: '', number: '', holder: '' };
  }
}

function giftAccountsForSection(sectionId: string, overrides: Record<string, string>): GiftAccount[] {
  const prefix = `${GIFT_ACCOUNT_PREFIX}${sectionId}::`;
  return Object.entries(overrides)
    .filter(([id]) => id.startsWith(prefix))
    .map(([id, value]) => parseGiftAccount(id, value));
}

/** Font Google yang sudah dimuat di index.html; nilai = CSS font-family. */
const FONT_OPTIONS: { label: string; value: string }[] = [
  { label: 'Bawaan template', value: '' },
  { label: 'Playfair Display', value: '"Playfair Display", serif' },
  { label: 'Cormorant Garamond', value: '"Cormorant Garamond", serif' },
  { label: 'Cinzel', value: '"Cinzel", serif' },
  { label: 'Montserrat', value: 'Montserrat, sans-serif' },
  { label: 'Poppins', value: 'Poppins, sans-serif' },
  { label: 'Great Vibes', value: '"Great Vibes", cursive' },
  { label: 'Alex Brush', value: '"Alex Brush", cursive' },
];

const TAG_LABELS: Record<string, string> = {
  h1: 'Judul utama',
  h2: 'Judul',
  h3: 'Subjudul',
  h4: 'Subjudul kecil',
  h5: 'Teks judul',
  h6: 'Teks judul',
  p: 'Paragraf',
  span: 'Teks',
  a: 'Tautan',
};

/** Label tipe yang terlalu umum; isinya sudah terlihat di kotak teks jadi tidak perlu ditampilkan. */
const GENERIC_TEXT_LABELS = new Set([
  'Judul utama',
  'Judul',
  'Subjudul',
  'Subjudul kecil',
  'Teks judul',
  'Paragraf',
  'Teks',
  'Teks daftar',
  'Tautan',
]);

/** Blok isi section yang seragam: judul blok + keterangan jumlah di kanan. */
function FieldGroup({
  icon,
  title,
  hint,
  children,
}: {
  icon: ReactNode;
  title: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="adm-section__field-group">
      <div className="adm-section__field-group-head">
        <h3 className="adm-section__field-group-title">
          {icon}
          {title}
        </h3>
        {hint ? <span className="adm-muted">{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}

export function SectionsTab({
  sections,
  isNew,
  hidden,
  setHidden,
  overrides,
  setOverrides,
  fontOverrides,
  setFontOverrides,
  linkOverrides,
  setLinkOverrides,
  media,
  imageOverrides,
  setImageOverrides,
  uploadPageId,
}: SectionsTabProps) {
  const [target, setTarget] = useState<PageImageGroup | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadTarget = useRef<PageImageGroup | null>(null);
  const resolved = useMemo(() => resolveImageOverrides(imageOverrides, media), [imageOverrides, media]);
  const hiddenIds = useMemo(
    () =>
      new Set(
        Object.keys(overrides)
          .filter((id) => id.startsWith(HIDDEN_PREFIX))
          .map((id) => id.slice(HIDDEN_PREFIX.length)),
      ),
    [overrides],
  );

  const addText = (sectionId: string) => {
    const id = `${CUSTOM_PREFIX}${sectionId}::${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    setOverrides((current) => ({ ...current, [id]: '' }));
  };

  const addGiftAccount = (sectionId: string) => {
    const id = `${GIFT_ACCOUNT_PREFIX}${sectionId}::${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    setOverrides((current) => ({
      ...current,
      [id]: JSON.stringify({ bank: '', number: '', holder: '' }),
    }));
  };

  const updateGiftAccount = (id: string, field: 'bank' | 'number' | 'holder', value: string) => {
    setOverrides((current) => {
      const account = parseGiftAccount(id, current[id] || '');
      return { ...current, [id]: JSON.stringify({ ...account, [field]: value }) };
    });
  };

  const removeGiftAccount = (id: string) => {
    setOverrides((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  };

  const removeText = (heading: SectionHeading) => {
    setOverrides((current) => {
      const next = { ...current };
      if (heading.id.startsWith(CUSTOM_PREFIX)) delete next[heading.id];
      else next[`${HIDDEN_PREFIX}${heading.id}`] = '';
      return next;
    });
    setFontOverrides((current) => {
      if (!current[heading.id]) return current;
      const next = { ...current };
      delete next[heading.id];
      return next;
    });
  };

  const restoreTexts = (ids: string[]) => {
    setOverrides((current) => {
      const next = { ...current };
      ids.forEach((id) => delete next[`${HIDDEN_PREFIX}${id}`]);
      return next;
    });
  };

  const customHeadings = (sectionId: string): SectionHeading[] =>
    Object.entries(overrides)
      .filter(([id]) => id.startsWith(`${CUSTOM_PREFIX}${sectionId}::`))
      .map(([id, text]) => ({ id, tag: 'p', text, label: 'Teks tambahan' }));

  const assign = (group: PageImageGroup, url: string, picked?: MediaRecord) => {
    const value = picked ? `media:${picked.id}` : url;
    setImageOverrides((current) => {
      const next = { ...current };
      group.urls.forEach((key) => {
        next[key] = value;
      });
      return next;
    });
  };

  /** Klik "Ganti" membuka file explorer; file yang dipilih langsung diunggah. */
  const openUpload = (group: PageImageGroup) => {
    if (busy) return;
    uploadTarget.current = group;
    if (fileRef.current) {
      fileRef.current.accept = group.kind === 'video' ? 'video/*' : group.kind === 'audio' ? 'audio/*' : 'image/*';
    }
    fileRef.current?.click();
  };

  const uploadSelected = async (file: File) => {
    const group = uploadTarget.current;
    uploadTarget.current = null;
    if (!group) return;
    try {
      setBusy(true);
      const record =
        group.kind === 'video' || group.kind === 'audio'
          ? await uploadMediaToMedia(file, group.kind, uploadPageId)
          : await uploadImageToMedia(file, uploadPageId);
      assign(group, record.url, uploadPageId ? undefined : record);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Gagal mengunggah file.');
    } finally {
      setBusy(false);
    }
  };

  const reset = (group: PageImageGroup) => {
    setImageOverrides((current) => {
      const next = { ...current };
      group.urls.forEach((key) => {
        delete next[key];
      });
      return next;
    });
  };

  /** Hapus gambar dari undangan dengan menandainya tersembunyi (bisa dipulihkan). */
  const hideImage = (group: PageImageGroup) => {
    setImageOverrides((current) => {
      const next = { ...current };
      group.urls.forEach((key) => {
        next[key] = HIDDEN_IMAGE_VALUE;
      });
      return next;
    });
  };

  const setVideoUrl = (group: PageImageGroup, url: string) => {
    if (url === group.urls[0]) reset(group);
    else assign(group, url);
  };

  return (
    <div className="adm-sections">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void uploadSelected(file);
          event.target.value = '';
        }}
      />
      {isNew && <p className="adm-note">Section manager tersedia setelah halaman disimpan.</p>}
      {busy && <p className="adm-note">Mengunggah media…</p>}
      {!isNew && sections.length === 0 && (
        <p className="adm-note">Konten halaman ini belum dimuat atau tidak memiliki section Elementor.</p>
      )}
      {!isNew && sections.length > 0 && (
        <p className="adm-note adm-note--compact">
          Ubah teks, tautan tombol, gambar, video, dan musik langsung di section masing-masing. Perubahan berlaku
          setelah tombol <strong>Simpan Perubahan</strong> ditekan.
        </p>
      )}

      {sections.map((section, index) => {
        const isHidden = hidden.includes(section.id);
        const giftAccounts = giftAccountsForSection(section.id, overrides);
        const hiddenHere = section.headings.filter((heading) => hiddenIds.has(heading.id));
        const visibleHeadings = [
          ...section.headings.filter((heading) => !hiddenIds.has(heading.id)),
          ...customHeadings(section.id),
        ];
        const regularHeadings = visibleHeadings.filter((heading) => !heading.group);
        const headingGroups = new Map<string, { id: string; label: string; headings: SectionHeading[] }>();
        visibleHeadings.forEach((heading) => {
          if (!heading.group) return;
          const group = headingGroups.get(heading.group.id) || {
            id: heading.group.id,
            label: heading.group.label,
            headings: [],
          };
          group.headings.push(heading);
          headingGroups.set(group.id, group);
        });
        const summary = [
          `${visibleHeadings.length} teks`,
          section.links.length ? `${section.links.length} tombol` : '',
          section.media.length ? `${section.media.length} media` : '',
        ]
          .filter(Boolean)
          .join(' · ');
        const renderHeading = (heading: SectionHeading) => {
          const current = overrides[heading.id] ?? heading.text;
          const label = heading.label || TAG_LABELS[heading.tag] || heading.tag.toUpperCase();
          const showLabel = !GENERIC_TEXT_LABELS.has(label);
          return (
            <div key={heading.id} className="adm-mini-field adm-mini-field--row">
              <label className="adm-mini-field__body">
                <span className="adm-mini-field__head">
                  {showLabel && <em>{label}</em>}
                  <select
                    className="adm-mini-field__font"
                    title="Ganti font teks ini"
                    value={fontOverrides[heading.id] ?? ''}
                    style={{ fontFamily: fontOverrides[heading.id] || undefined }}
                    onChange={(event) => {
                      const value = event.target.value;
                      setFontOverrides((state) => {
                        const next = { ...state };
                        if (value) next[heading.id] = value;
                        else delete next[heading.id];
                        return next;
                      });
                    }}
                  >
                    {FONT_OPTIONS.map((font) => (
                      <option key={font.label} value={font.value} style={{ fontFamily: font.value || undefined }}>
                        {font.label}
                      </option>
                    ))}
                    {media
                      .filter((font) => font.type === 'font' && font.url)
                      .map((font) => {
                        const value = mediaFontFamily(font.id);
                        return (
                          <option key={mediaFontFamilyName(font.id)} value={value} style={{ fontFamily: value }}>
                            {font.name}
                          </option>
                        );
                      })}
                  </select>
                </span>
                <textarea
                  rows={1}
                  name={heading.id}
                  value={current}
                  onChange={(event) =>
                    setOverrides((state) => ({ ...state, [heading.id]: event.target.value }))
                  }
                />
              </label>
              <button
                type="button"
                className="adm-btn adm-btn--sm adm-btn--ghost adm-mini-field__delete"
                title="Hapus teks ini dari undangan"
                onClick={() => removeText(heading)}
              >
                <Trash2 size={13} />
              </button>
            </div>
          );
        };
        return (
          <article key={section.id} className={`adm-section ${isHidden ? 'is-hidden' : ''}`}>
            <header>
              <div>
                <span className="adm-section__index">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <strong>{section.label || 'Section'}</strong>
                </div>
              </div>
              <div className="adm-section__tools">
                <span className="adm-muted">{summary}</span>
                {!isNew && (
                  <button
                    type="button"
                    className="adm-btn adm-btn--sm adm-btn--ghost"
                    onClick={() => addText(section.id)}
                  >
                    <Plus size={14} /> Tambah
                  </button>
                )}
                {hiddenHere.length > 0 && (
                  <button
                    type="button"
                    className="adm-btn adm-btn--sm adm-btn--ghost"
                    onClick={() => restoreTexts(hiddenHere.map((heading) => heading.id))}
                  >
                    <RotateCcw size={14} /> Pulihkan ({hiddenHere.length})
                  </button>
                )}
                <button
                  type="button"
                  className="adm-btn adm-btn--sm adm-btn--ghost"
                  onClick={() =>
                    setHidden((current) =>
                      isHidden ? current.filter((item) => item !== section.id) : [...current, section.id],
                    )
                  }
                >
                  {isHidden ? <Eye size={14} /> : <EyeOff size={14} />}
                  {isHidden ? 'Tampilkan' : 'Sembunyikan'}
                </button>
              </div>
            </header>

            {regularHeadings.length > 0 && (
              <FieldGroup
                icon={<Type size={12} />}
                title="Teks & Judul"
                hint={`${regularHeadings.length} teks`}
              >
                <div className="adm-section__texts">{regularHeadings.map(renderHeading)}</div>
              </FieldGroup>
            )}

            {Array.from(headingGroups.values())
              .sort((left, right) => HEADING_GROUP_ORDER.indexOf(left.id) - HEADING_GROUP_ORDER.indexOf(right.id))
              .map((group) => (
              <div key={group.id} className="adm-section__field-group">
                <div className="adm-section__field-group-head">
                  <h3 className="adm-section__field-group-title">{group.label}</h3>
                  {group.id === 'gift-accounts' && !isNew && (
                    <button
                      type="button"
                      className="adm-btn adm-btn--sm adm-btn--ghost"
                      onClick={() => addGiftAccount(section.id)}
                    >
                      <Plus size={14} /> Tambah rekening
                    </button>
                  )}
                </div>
                <div className="adm-section__texts">
                  {group.headings.map(renderHeading)}
                  {group.id === 'gift-accounts' && giftAccounts.map((account) => (
                    <div className="adm-gift-account-entry" key={account.id}>
                      <label className="adm-mini-field">
                        <span className="adm-mini-field__head"><em>Nama bank</em></span>
                        <input
                          value={account.bank}
                          onChange={(event) => updateGiftAccount(account.id, 'bank', event.target.value)}
                        />
                      </label>
                      <label className="adm-mini-field">
                        <span className="adm-mini-field__head"><em>Nomor rekening</em></span>
                        <input
                          value={account.number}
                          onChange={(event) => updateGiftAccount(account.id, 'number', event.target.value)}
                        />
                      </label>
                      <label className="adm-mini-field">
                        <span className="adm-mini-field__head"><em>Nama pemilik</em></span>
                        <input
                          value={account.holder}
                          onChange={(event) => updateGiftAccount(account.id, 'holder', event.target.value)}
                        />
                      </label>
                      <button
                        type="button"
                        className="adm-btn adm-btn--sm adm-btn--ghost adm-mini-field__delete"
                        title="Hapus rekening tambahan"
                        aria-label={`Hapus rekening ${account.bank || 'tambahan'}`}
                        onClick={() => removeGiftAccount(account.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
              ))}

            {section.countdowns.length > 0 && (
              <FieldGroup
                icon={<Clock size={12} />}
                title="Waktu Countdown"
                hint={`zona waktu ${COUNTDOWN_TIME_ZONE}`}
              >
                <div className="adm-section__texts adm-section__texts--single">
                  {section.countdowns.map((countdown) => {
                    const key = `${COUNTDOWN_PREFIX}${countdown.id}`;
                    const timestamp = Number(overrides[key]) || countdown.timestamp;
                    return (
                      <label key={key} className="adm-mini-field">
                        <span className="adm-mini-field__head">
                          <em>Tanggal &amp; waktu</em>
                        </span>
                        <input
                          type="datetime-local"
                          value={countdownInputValue(timestamp)}
                          onChange={(event) => {
                            const nextTimestamp = countdownTimestamp(event.target.value);
                            if (nextTimestamp === null) return;
                            setOverrides((state) => ({ ...state, [key]: String(nextTimestamp) }));
                          }}
                        />
                      </label>
                    );
                  })}
                </div>
              </FieldGroup>
            )}

            {section.links.length > 0 && (
              <FieldGroup
                icon={<Link2 size={12} />}
                title="Tautan Tombol"
                hint={`${section.links.length} tombol`}
              >
                <div className="adm-section__texts adm-section__texts--single">
                  <p className="adm-note adm-note--compact">
                    Isi URL tombol di bawah. Kosongkan untuk memakai tautan bawaan template.
                  </p>
                  {section.links.map((link) => (
                    <label key={link.id} className="adm-mini-field">
                      <span className="adm-mini-field__head">
                        <em>{link.label}</em>
                        <span className="adm-muted">{link.text}</span>
                      </span>
                      <input
                        type="url"
                        value={linkOverrides[link.id] ?? link.href}
                        placeholder={link.href}
                        onChange={(event) =>
                          setLinkOverrides((state) => {
                            const next = { ...state };
                            const value = event.target.value.trim();
                            if (value) next[link.id] = value;
                            else delete next[link.id];
                            return next;
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              </FieldGroup>
            )}

            {section.media.length > 0 && (
              <SectionImages
                groups={section.media}
                resolved={resolved}
                overrides={imageOverrides}
                onUpload={openUpload}
                onPick={setTarget}
                onDelete={hideImage}
                onVideoUrlChange={setVideoUrl}
                onReset={reset}
              />
            )}

            {visibleHeadings.length === 0 && section.media.length === 0 && section.links.length === 0 && (
              <p className="adm-section__asset-note">
                <ImageIcon size={14} />
                <span>
                  Section ini berisi widget non-teks tanpa gambar. Aset dekoratif halaman tetap bisa diatur di tab{' '}
                  <strong>Gambar &amp; Aset</strong>.
                </span>
              </p>
            )}
          </article>
        );
      })}

      <MediaPicker
        open={Boolean(target)}
        selected={target ? target.urls.map((url) => resolved[url]).find(Boolean) : undefined}
        kind={target?.kind === 'video' || target?.kind === 'audio' ? target.kind : 'image'}
        title={target ? `Ganti ${target.label || target.name}` : 'Pilih media'}
        description="Pilih aset dari Media, unggah file baru, atau tempel URL. Semua varian ukuran aset ini ikut memakai sumber yang sama."
        uploadPageId={uploadPageId}
        onClose={() => setTarget(null)}
        onSelect={(url, picked) => {
          if (target) assign(target, url, picked);
        }}
      />
    </div>
  );
}
