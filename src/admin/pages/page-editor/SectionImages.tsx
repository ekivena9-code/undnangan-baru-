import { ExternalLink, Film, Image as ImageIcon, Images, Music, RotateCcw, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MediaRole, PageImageGroup } from '../../../utils/pageAssets';
import { assetUrl } from '../../../utils/assetUrl';
import { isHiddenImageOverride } from '../../../utils/imageOverrides';
import { parseVideoLink } from '../../../utils/mediaLink';

interface SectionImagesProps {
  groups: PageImageGroup[];
  resolved: Record<string, string>;
  overrides: Record<string, string>;
  /** Buka file explorer untuk mengunggah gambar/video/musik baru langsung dari komputer. */
  onUpload: (group: PageImageGroup) => void;
  /** Buka pustaka Media untuk memakai aset yang sudah pernah diunggah. */
  onPick: (group: PageImageGroup) => void;
  /** Hapus gambar dari undangan (bisa dipulihkan). */
  onDelete: (group: PageImageGroup) => void;
  onVideoUrlChange: (group: PageImageGroup, url: string) => void;
  onReset: (group: PageImageGroup) => void;
}

const ROLE_LABEL: Partial<Record<MediaRole, string>> = {
  cover: 'Cover',
  couple: 'Pengantin',
  gallery: 'Galeri',
  background: 'Background',
  ornament: 'Ornamen',
  video: 'Video',
  music: 'Musik',
};

function replacementOf(group: PageImageGroup, resolved: Record<string, string>): string {
  return group.urls.map((url) => resolved[url]).find(Boolean) || '';
}

/** Nilai override mentah (URL baru, token media, atau penanda gambar dihapus). */
function overrideOf(group: PageImageGroup, overrides: Record<string, string>): string {
  return group.urls.map((url) => overrides[url]).find(Boolean) || '';
}

function isHidden(group: PageImageGroup, overrides: Record<string, string>): boolean {
  return isHiddenImageOverride(overrideOf(group, overrides));
}

function shortUrl(url: string): string {
  if (!url) return '';
  const clean = url.split('?')[0].split('#')[0];
  const parts = clean.split('/').filter(Boolean);
  return parts.slice(-2).join('/') || clean;
}

function providerLabel(group: PageImageGroup): string {
  if (group.kind === 'audio') return 'Audio';
  if (group.provider === 'youtube') return 'YouTube';
  if (group.provider === 'vimeo') return 'Vimeo';
  return 'File video';
}

function Actions({
  group,
  replacement,
  hidden,
  onUpload,
  onPick,
  onDelete,
  onReset,
}: {
  group: PageImageGroup;
  replacement: string;
  hidden?: boolean;
  onUpload: (group: PageImageGroup) => void;
  onPick: (group: PageImageGroup) => void;
  onDelete?: (group: PageImageGroup) => void;
  onReset: (group: PageImageGroup) => void;
}) {
  const noun = group.kind === 'video' ? 'video' : group.kind === 'audio' ? 'musik' : 'gambar';
  const name = group.label || group.name;
  return (
    <div className="adm-section-image__actions">
      <button type="button" onClick={() => onUpload(group)} title={`Unggah ${noun} baru dari komputer`}>
        {replacement ? 'Ganti lagi' : 'Ganti'}
      </button>
      <button type="button" aria-label={`Pilih ${name} dari Media`} title="Pilih dari Media" onClick={() => onPick(group)}>
        <Images size={11} />
      </button>
      {onDelete &&
        (hidden ? (
          <button type="button" aria-label={`Pulihkan ${name}`} title="Pulihkan gambar ini" onClick={() => onReset(group)}>
            <RotateCcw size={11} />
          </button>
        ) : (
          <button type="button" aria-label={`Hapus ${name}`} title="Hapus gambar dari undangan" onClick={() => onDelete(group)}>
            <Trash2 size={11} />
          </button>
        ))}
      {replacement && !hidden && (
        <button type="button" aria-label={`Reset ${name}`} title="Kembalikan ke gambar asli" onClick={() => onReset(group)}>
          <RotateCcw size={11} />
        </button>
      )}
    </div>
  );
}

function ImageCard({
  group,
  replacement,
  hidden,
  onUpload,
  onPick,
  onDelete,
  onReset,
}: {
  group: PageImageGroup;
  replacement: string;
  hidden: boolean;
  onUpload: (group: PageImageGroup) => void;
  onPick: (group: PageImageGroup) => void;
  onDelete: (group: PageImageGroup) => void;
  onReset: (group: PageImageGroup) => void;
}) {
  const cls = ['adm-section-image', replacement ? 'is-changed' : '', hidden ? 'is-hidden' : ''].filter(Boolean).join(' ');
  return (
    <figure className={cls}>
      <span className="adm-section-image__preview">
        <img src={assetUrl(replacement || group.preview)} alt={group.label || group.name} loading="lazy" />
        {replacement && <span className="adm-section-image__flag">Diganti</span>}
        {hidden && <span className="adm-section-image__flag adm-section-image__flag--hidden">Dihapus</span>}
        {group.role && ROLE_LABEL[group.role] && (
          <span className="adm-section-image__role">{ROLE_LABEL[group.role]}</span>
        )}
      </span>
      <figcaption title={`${group.label || group.name} · ${group.name}`}>{group.label || group.name}</figcaption>
      <Actions
        group={group}
        replacement={replacement}
        hidden={hidden}
        onUpload={onUpload}
        onPick={onPick}
        onDelete={onDelete}
        onReset={onReset}
      />
    </figure>
  );
}

function VideoCard({
  group,
  replacement,
  hidden,
  onUpload,
  onPick,
  onDelete,
  onVideoUrlChange,
  onReset,
}: {
  group: PageImageGroup;
  replacement: string;
  hidden: boolean;
  onUpload: (group: PageImageGroup) => void;
  onPick: (group: PageImageGroup) => void;
  onDelete: (group: PageImageGroup) => void;
  onVideoUrlChange: (group: PageImageGroup, url: string) => void;
  onReset: (group: PageImageGroup) => void;
}) {
  const source = replacement || group.preview || group.urls[0] || '';
  const youtubeSource = group.urls.find((url) => parseVideoLink(url)?.provider === 'youtube') || '';
  const youtubeFieldId = `youtube-url-${group.widgetId || group.id}`;
  const [youtubeUrl, setYoutubeUrl] = useState(replacement || youtubeSource);
  const [youtubeUrlInvalid, setYoutubeUrlInvalid] = useState(false);

  useEffect(() => {
    setYoutubeUrl(replacement || youtubeSource);
    setYoutubeUrlInvalid(false);
  }, [replacement, youtubeSource]);

  const showYoutubeUrl =
    group.provider === 'youtube' && (!replacement || parseVideoLink(replacement)?.provider === 'youtube');

  const previewLink = parseVideoLink(replacement);
  const previewUrl = previewLink?.thumbnail || group.preview;

  return (
    <article className={['adm-section-media', replacement ? 'is-changed' : '', hidden ? 'is-hidden' : ''].filter(Boolean).join(' ')}>
      <div className="adm-section-media__preview">
        {previewUrl ? (
          <img src={assetUrl(previewUrl)} alt={group.label || group.name} loading="lazy" />
        ) : (
          <span className="adm-section-media__icon">
            <Film size={20} />
          </span>
        )}
        <span className="adm-section-media__badge">{providerLabel(group)}</span>
        {replacement && <span className="adm-section-image__flag">Diganti</span>}
        {hidden && <span className="adm-section-image__flag adm-section-image__flag--hidden">Dihapus</span>}
      </div>
      <div className="adm-section-media__body">
        <strong>{group.label || group.name}</strong>
        <code title={source}>{shortUrl(source)}</code>
        {showYoutubeUrl && (
          <label className="adm-mini-field">
            <span className="adm-mini-field__head">
              <em>Tautan YouTube</em>
            </span>
            <input
              id={youtubeFieldId}
              name={youtubeFieldId}
              type="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              value={youtubeUrl}
              aria-invalid={youtubeUrlInvalid || undefined}
              aria-describedby={`${youtubeFieldId}-hint${youtubeUrlInvalid ? ` ${youtubeFieldId}-error` : ''}`}
              onChange={(event) => {
                setYoutubeUrl(event.target.value);
                setYoutubeUrlInvalid(false);
              }}
              onBlur={() => {
                if (parseVideoLink(youtubeUrl)?.provider !== 'youtube') {
                  setYoutubeUrlInvalid(true);
                  return;
                }
                onVideoUrlChange(group, youtubeUrl.trim());
              }}
            />
            <span id={`${youtubeFieldId}-hint`} className="adm-muted">
              Perubahan berlaku setelah Simpan Perubahan ditekan.
            </span>
            {youtubeUrlInvalid && (
              <span id={`${youtubeFieldId}-error`} className="adm-muted" role="alert">
                Masukkan tautan YouTube atau youtu.be yang valid.
              </span>
            )}
          </label>
        )}
        <Actions
          group={group}
          replacement={replacement}
          hidden={hidden}
          onUpload={onUpload}
          onPick={onPick}
          onDelete={onDelete}
          onReset={onReset}
        />
      </div>
    </article>
  );
}

function AudioCard({
  group,
  replacement,
  onUpload,
  onPick,
  onReset,
}: {
  group: PageImageGroup;
  replacement: string;
  onUpload: (group: PageImageGroup) => void;
  onPick: (group: PageImageGroup) => void;
  onReset: (group: PageImageGroup) => void;
}) {
  const source = replacement || group.preview || group.urls[0] || '';
  return (
    <article className={`adm-section-media adm-section-media--audio ${replacement ? 'is-changed' : ''}`}>
      <div className="adm-section-media__preview adm-section-media__preview--audio">
        <Music size={20} />
        {replacement && <span className="adm-section-image__flag">Diganti</span>}
      </div>
      <div className="adm-section-media__body">
        <strong>{group.label || group.name}</strong>
        <code title={source}>{shortUrl(source)}</code>
        {source && <audio controls preload="none" src={assetUrl(source)} />}
        <Actions group={group} replacement={replacement} onUpload={onUpload} onPick={onPick} onReset={onReset} />
      </div>
    </article>
  );
}

export function SectionImages({ groups, resolved, overrides, onUpload, onPick, onDelete, onVideoUrlChange, onReset }: SectionImagesProps) {
  const replaced = groups.filter((group) =>
    group.urls.some((url) => overrides[url] && !isHiddenImageOverride(overrides[url])),
  ).length;
  const removed = groups.filter((group) => isHidden(group, overrides)).length;
  const images = groups.filter((group) => (group.kind || 'image') === 'image');
  const videos = groups.filter((group) => group.kind === 'video');
  const audios = groups.filter((group) => group.kind === 'audio');

  const mainImages = images.filter((group) => group.role !== 'ornament' && group.role !== 'background');
  const extraImages = images.filter((group) => group.role === 'ornament' || group.role === 'background');
  const total = groups.length;

  return (
    <div className="adm-section__images">
      <div className="adm-section__images-head">
        <span>
          <ImageIcon size={13} /> Media di section ini
        </span>
        <span className="adm-muted">
          {total} aset
          {images.length > 0 ? ` · ${images.length} gambar` : ''}
          {videos.length > 0 ? ` · ${videos.length} video` : ''}
          {audios.length > 0 ? ` · ${audios.length} musik` : ''}
          {replaced > 0 ? ` · ${replaced} diganti` : ''}
          {removed > 0 ? ` · ${removed} dihapus` : ''}
        </span>
      </div>

      {mainImages.length > 0 && (
        <div className="adm-section__images-track">
          {mainImages.map((group) => (
            <ImageCard
              key={group.id}
              group={group}
              replacement={replacementOf(group, resolved)}
              hidden={isHidden(group, overrides)}
              onUpload={onUpload}
              onPick={onPick}
              onDelete={onDelete}
              onReset={onReset}
            />
          ))}
        </div>
      )}

      {videos.length > 0 && (
        <div className="adm-section__media-block">
          <div className="adm-section__media-title">
            <Film size={12} /> Video ({videos.length})
          </div>
          <div className="adm-section__media-list">
            {videos.map((group) => (
              <VideoCard
                key={group.id}
                group={group}
                replacement={replacementOf(group, resolved)}
                hidden={isHidden(group, overrides)}
                onUpload={onUpload}
                onPick={onPick}
                onDelete={onDelete}
                onVideoUrlChange={onVideoUrlChange}
                onReset={onReset}
              />
            ))}
          </div>
        </div>
      )}

      {audios.length > 0 && (
        <div className="adm-section__media-block">
          <div className="adm-section__media-title">
            <Music size={12} /> Musik ({audios.length})
          </div>
          <div className="adm-section__media-list">
            {audios.map((group) => (
              <AudioCard
                key={group.id}
                group={group}
                replacement={replacementOf(group, resolved)}
                onUpload={onUpload}
                onPick={onPick}
                onReset={onReset}
              />
            ))}
          </div>
        </div>
      )}

      {extraImages.length > 0 && (
        <div className="adm-section__extras">
          <div className="adm-section__extras-head">
            <span>
              <ImageIcon size={12} /> Background &amp; ornamen ({extraImages.length})
            </span>
            <em>aset dekoratif — bisa diganti tanpa mengubah foto utama</em>
          </div>
          <div className="adm-section__images-track">
            {extraImages.map((group) => (
              <ImageCard
                key={group.id}
                group={group}
                replacement={replacementOf(group, resolved)}
                hidden={isHidden(group, overrides)}
                onUpload={onUpload}
                onPick={onPick}
                onDelete={onDelete}
                onReset={onReset}
              />
            ))}
          </div>
        </div>
      )}

      {total > 0 && (
        <p className="adm-section__media-hint">
          <ExternalLink size={11} /> Gambar dekoratif lain tetap tersedia di tab <strong>Gambar &amp; Aset</strong>.
        </p>
      )}
    </div>
  );
}
