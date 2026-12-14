import { useCallback, useEffect, useMemo, useState } from 'react';
import { Save, Search, Trash2 } from 'lucide-react';
import type { PageRecord } from '../../data/types';
import { rupiah } from '../../utils/format';
import { parsePositiveInteger, validatePricePair } from '../../utils/price';
import { updatePage, useDatabase } from '../../services/store';
import { resolveMediaRef } from '../../utils/mediaRef';
import { deleteBasePrice, listBasePrices, setBasePrices as saveBasePrices } from '../../services/affiliate';
import { PageHeader, StatusPill } from '../ui';

interface PriceDraft {
  price: string;
  priceCompare: string;
}

function draftFromPage(page: PageRecord): PriceDraft {
  return {
    price: page.price ? String(page.price) : '',
    priceCompare: page.priceCompare ? String(page.priceCompare) : '',
  };
}

export function PricesPage() {
  const db = useDatabase();
  const [drafts, setDrafts] = useState<Record<number, PriceDraft>>({});
  const [basePrices, setBasePrices] = useState<Record<number, number>>({});
  const [baseDrafts, setBaseDrafts] = useState<Record<number, string>>({});
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savingBase, setSavingBase] = useState(false);

  const loadBasePrices = useCallback(async () => {
    const rows = await listBasePrices();
    setBasePrices(rows);
  }, []);

  useEffect(() => {
    let active = true;
    loadBasePrices().catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Harga dasar tidak dapat dimuat.');
    });
    return () => {
      active = false;
    };
  }, [loadBasePrices]);

  const templates = useMemo(
    () => db.pages.filter((page) => page.kind === 'template').sort((a, b) => a.order - b.order),
    [db.pages],
  );
  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return templates;
    return templates.filter((page) => `${page.label} ${page.templateName || ''} ${page.slug}`.toLowerCase().includes(term));
  }, [templates, query]);

  const draftFor = (page: PageRecord) => drafts[page.id] ?? draftFromPage(page);
  const baseDraftFor = (page: PageRecord) =>
    baseDrafts[page.id] ?? (basePrices[page.id] ? String(basePrices[page.id]) : '');

  const changedCount = templates.filter((page) => {
    const draft = drafts[page.id];
    if (!draft) return false;
    const initial = draftFromPage(page);
    return draft.price !== initial.price || draft.priceCompare !== initial.priceCompare;
  }).length;

  const baseUpserts = useMemo(
    () =>
      templates.flatMap((page) => {
        const raw = baseDrafts[page.id];
        if (raw === undefined) return [];
        const trimmed = raw.trim();
        if (!trimmed) return [];
        const value = parsePositiveInteger(trimmed);
        if (value === null) return [];
        if (basePrices[page.id] === value) return [];
        return [{ templateId: page.id, basePrice: value, label: page.label }];
      }),
    [baseDrafts, basePrices, templates],
  );
  const baseDeletes = useMemo(
    () =>
      templates.flatMap((page) => {
        const raw = baseDrafts[page.id];
        if (raw === undefined) return [];
        if (raw.trim() !== '') return [];
        if (!basePrices[page.id]) return [];
        return [{ templateId: page.id, label: page.label }];
      }),
    [baseDrafts, basePrices, templates],
  );
  const baseChangedCount = baseUpserts.length + baseDeletes.length;

  const sellingPriceInvalid = (page: PageRecord) => validatePricePair(draftFor(page).price, draftFor(page).priceCompare);
  const basePriceInvalid = (page: PageRecord) => {
    const raw = baseDraftFor(page).trim();
    if (!raw) return null;
    return parsePositiveInteger(raw) === null ? 'Harga dasar harus berupa angka bulat lebih dari 0.' : null;
  };

  const setDraft = (page: PageRecord, patch: Partial<PriceDraft>) => {
    setDrafts((current) => ({ ...current, [page.id]: { ...(current[page.id] ?? draftFromPage(page)), ...patch } }));
    setNotice(null);
    setError(null);
  };

  const save = () => {
    const changes: { id: number; price: number; priceCompare: number | null }[] = [];
    for (const page of templates) {
      const draft = drafts[page.id];
      if (!draft) continue;
      const invalid = validatePricePair(draft.price, draft.priceCompare);
      if (invalid) {
        setError(`${page.label}: ${invalid}`);
        return;
      }
      const price = parsePositiveInteger(draft.price)!;
      const base = basePrices[page.id];
      if (base && price < base) {
        setError(`${page.label}: harga jual konsumen (Rp ${price.toLocaleString('id-ID')}) di bawah harga dasar (Rp ${base.toLocaleString('id-ID')}).`);
        return;
      }
      const priceCompare = draft.priceCompare.trim() ? parsePositiveInteger(draft.priceCompare) : null;
      changes.push({ id: page.id, price, priceCompare });
    }
    if (!changes.length) return;
    changes.forEach(({ id, price, priceCompare }) => updatePage(id, { price, priceCompare }));
    setDrafts({});
    setNotice(`${changes.length} harga jual tersimpan dan tersinkron ke website.`);
  };

  const saveBase = async () => {
    for (const page of templates) {
      const raw = baseDrafts[page.id];
      if (raw === undefined) continue;
      if (raw.trim() && parsePositiveInteger(raw) === null) {
        setError(`${page.label}: harga dasar harus berupa angka bulat lebih dari 0.`);
        return;
      }
    }
    if (!baseChangedCount) return;
    if (baseDeletes.length) {
      const names = baseDeletes.map((item) => item.label).slice(0, 4).join(', ');
      const more = baseDeletes.length > 4 ? `, +${baseDeletes.length - 4} lainnya` : '';
      const ok = window.confirm(
        `Hapus harga dasar untuk ${baseDeletes.length} template (${names}${more})? ` +
          'Affiliate tidak bisa menjual template itu sampai harga dasar diatur lagi.',
      );
      if (!ok) return;
    }
    setSavingBase(true);
    setError(null);
    setNotice(null);
    try {
      const savedCount = await saveBasePrices(baseUpserts.map(({ templateId, basePrice }) => ({ templateId, basePrice })));
      for (const item of baseDeletes) await deleteBasePrice(item.templateId);
      await loadBasePrices();
      setBaseDrafts({});
      const parts: string[] = [];
      if (savedCount) parts.push(`${savedCount} disimpan`);
      if (baseDeletes.length) parts.push(`${baseDeletes.length} dihapus`);
      setNotice(`Harga dasar: ${parts.join(', ')}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Harga dasar tidak dapat disimpan.');
    } finally {
      setSavingBase(false);
    }
  };

  return (
    <div className="adm-page">
      <PageHeader
        eyebrow="Bisnis"
        title="Kelola Harga"
        description="Atur harga jual konsumen dan harga dasar affiliate. Harga dasar menjadi batas minimum harga jual affiliate."
        actions={
          <>
            <button type="button" className="adm-btn adm-btn--ghost" onClick={() => void saveBase()} disabled={!baseChangedCount || savingBase}>
              <Save size={15} /> {savingBase ? 'Menyimpan…' : `Simpan Harga Dasar${baseChangedCount > 0 ? ` (${baseChangedCount})` : ''}`}
            </button>
            <button type="button" className="adm-btn adm-btn--dark" onClick={save} disabled={!changedCount}>
              <Save size={15} /> Simpan Harga Jual{changedCount > 0 ? ` (${changedCount})` : ''}
            </button>
          </>
        }
      />

      {notice && <p className="adm-notice adm-notice--ok" role="status">{notice}</p>}
      {error && <p className="adm-notice adm-notice--error" role="alert">{error}</p>}

      <section className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-search">
            <Search size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari template…" aria-label="Cari template" />
          </div>
          <p className="adm-price-summary">
            {templates.length} template · {templates.filter((page) => page.status === 'published').length} tayang · {templates.filter((page) => page.status !== 'published').length} draft
          </p>
        </div>

        <div className="adm-template-grid adm-price-grid">
          {visible.map((page) => {
            const draft = draftFor(page);
            const price = parsePositiveInteger(draft.price);
            const compare = parsePositiveInteger(draft.priceCompare);
            const base = basePrices[page.id];
            const sellingInvalid = sellingPriceInvalid(page);
            const baseInvalid = basePriceInvalid(page);
            const belowBase = price != null && base != null && price < base;
            const margin = price != null && base != null ? price - base : null;
            return (
              <article className="adm-template adm-price-card" key={page.id}>
                <div className="adm-template__media">
                  <img src={resolveMediaRef(page.thumb, db.media)} alt={`Template ${page.label}`} loading="lazy" />
                  <StatusPill status={page.status === 'published' ? 'published' : 'draft'} />
                </div>
                <div className="adm-price-card__body">
                  <div className="adm-price-card__head">
                    <h3>{page.templateName || page.label}</h3>
                    <code>{page.slug}</code>
                  </div>

                  <div className="adm-price-fields">
                    <div className="adm-price-field">
                      <span className="adm-price-field__label">Harga jual konsumen</span>
                      <input
                        className={`adm-input-plain${sellingInvalid || belowBase ? ' is-error' : ''}`}
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        value={draft.price}
                        onChange={(event) => setDraft(page, { price: event.target.value })}
                        aria-label={`Harga jual konsumen ${page.label}`}
                      />
                      <small>{price ? rupiah(price) : 'Belum ada harga'}</small>
                    </div>
                    <div className="adm-price-field">
                      <span className="adm-price-field__label">Harga coret</span>
                      <input
                        className={`adm-input-plain${sellingInvalid && draft.priceCompare.trim() ? ' is-error' : ''}`}
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        value={draft.priceCompare}
                        onChange={(event) => setDraft(page, { priceCompare: event.target.value })}
                        aria-label={`Harga coret ${page.label}`}
                      />
                      <small>{compare ? rupiah(compare) : 'Opsional'}</small>
                    </div>
                  </div>

                  <div className="adm-price-field">
                    <span className="adm-price-field__label">Harga dasar affiliate</span>
                    <div className="adm-price-field__input">
                      <input
                        className={`adm-input-plain${baseInvalid ? ' is-error' : ''}`}
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        value={baseDraftFor(page)}
                        placeholder="Belum diatur"
                        onChange={(event) => {
                          setBaseDrafts((current) => ({ ...current, [page.id]: event.target.value }));
                          setNotice(null);
                          setError(null);
                        }}
                        aria-label={`Harga dasar affiliate ${page.label}`}
                      />
                      {base ? (
                        <button
                          type="button"
                          className="adm-icon-btn adm-icon-btn--danger"
                          title="Hapus harga dasar"
                          aria-label={`Hapus harga dasar ${page.label}`}
                          onClick={() => setBaseDrafts((current) => ({ ...current, [page.id]: '' }))}
                        >
                          <Trash2 size={14} />
                        </button>
                      ) : null}
                    </div>
                    <small>{base ? `${rupiah(base)} · batas minimum` : 'Kosongkan & simpan untuk hapus'}</small>
                  </div>

                  <div className="adm-price-card__foot">
                    <span className="adm-price-field__label">Komisi affiliate</span>
                    {margin == null ? (
                      <small>—</small>
                    ) : belowBase ? (
                      <strong className="adm-text-danger">Di bawah dasar</strong>
                    ) : (
                      <strong className="adm-price-preview">{rupiah(margin)}</strong>
                    )}
                  </div>

                  {sellingInvalid ? <small className="adm-text-danger">{sellingInvalid}</small> : null}
                  {baseInvalid ? <small className="adm-text-danger">{baseInvalid}</small> : null}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <div className="adm-note">
        Klik <strong>Simpan Harga Jual</strong> untuk harga publik, dan <strong>Simpan Harga Dasar</strong> untuk harga dasar affiliate.
        Harga jual konsumen tidak boleh di bawah harga dasar. Harga dasar juga terlihat oleh affiliate sebagai batas minimum harga jual.
      </div>
    </div>
  );
}
