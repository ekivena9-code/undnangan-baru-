import { useEffect, useMemo, useState } from 'react';
import { Clipboard, MessageCircle } from 'lucide-react';
import type { PageRecord } from '../../data/types';
import { whatsappLink } from '../../utils/nota';
import { Field, Modal } from '../ui';

interface GreetingTemplate {
  id: string;
  label: string;
  message: string;
}

/**
 * Nama tamu disisipkan lewat query `?to=`, mengikuti konvensi template undangan
 * yang membacanya dengan `getURLParameter("to")` pada HTML template.
 */
const GUEST_PARAM = 'to';

const TEMPLATES: GreetingTemplate[] = [
  {
    id: 'islami',
    label: 'Islami',
    message: [
      "Assalamu'alaikum warahmatullahi wabarakatuh.",
      '',
      'Tanpa mengurangi rasa hormat, kami mengundang {nama} untuk hadir di acara {acara}.',
      '',
      'Tautan undangan kami:',
      '{tautan}',
      '',
      'Merupakan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir. Terima kasih.',
      '',
      "Wassalamu'alaikum warahmatullahi wabarakatuh.",
    ].join('\n'),
  },
  {
    id: 'formal',
    label: 'Formal',
    message: [
      'Dengan hormat,',
      '',
      'Kami mengundang {nama} untuk menghadiri acara {acara}.',
      '',
      'Detail acara dan undangan lengkap dapat dibuka melalui tautan berikut:',
      '{tautan}',
      '',
      'Atas perhatian dan kehadirannya kami ucapkan terima kasih.',
    ].join('\n'),
  },
  {
    id: 'hangat',
    label: 'Hangat',
    message: [
      'Halo {nama}!',
      '',
      'Dengan penuh kebahagiaan kami mengundangmu ke acara {acara}.',
      '',
      'Buka undangan lengkapnya di sini:',
      '{tautan}',
      '',
      'Sampai jumpa di hari bahagia kami.',
    ].join('\n'),
  },
  {
    id: 'singkat',
    label: 'Singkat',
    message: ['Hai {nama}, kami mengundangmu ke {acara}.', '', 'Undangan: {tautan}'].join('\n'),
  },
];

// Target ES2020: tanpa String.replaceAll, jadi pakai split/join.
function fillPlaceholders(template: string, values: Record<string, string>): string {
  return Object.keys(values).reduce(
    (text, key) => text.split(`{${key}}`).join(values[key]),
    template,
  );
}

export function InvitationShareModal({
  open,
  onClose,
  page,
}: {
  open: boolean;
  onClose: () => void;
  page: PageRecord;
}) {
  const [namesInput, setNamesInput] = useState('');
  const [templateId, setTemplateId] = useState(TEMPLATES[0].id);
  const [message, setMessage] = useState(TEMPLATES[0].message);
  const [feedback, setFeedback] = useState<string | null>(null);

  const baseUrl = `${window.location.origin}${page.route}`;
  const eventName = page.label || page.title || 'pernikahan kami';
  const names = useMemo(
    () => namesInput.split(/\r?\n/).map((name) => name.trim()).filter(Boolean),
    [namesInput],
  );
  const guests = useMemo(
    () =>
      names.map((name) => {
        const link = `${baseUrl}?${GUEST_PARAM}=${encodeURIComponent(name)}`;
        return { name, link, text: fillPlaceholders(message, { nama: name, acara: eventName, tautan: link }) };
      }),
    [names, message, baseUrl, eventName],
  );

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 2200);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setFeedback('Teks tidak dapat disalin otomatis. Pilih teksnya lalu salin manual.');
      return;
    }
    setFeedback(label);
  };

  return (
    <Modal
      open={open}
      wide
      title="Bagikan undangan"
      description="Tulis daftar nama tamu, pilih contoh ucapan, lalu kirim tautan undangan yang sudah dipersonalisasi."
      onClose={onClose}
    >
      <div className="adm-stack">
        {page.status !== 'published' && (
          <p className="adm-notice adm-notice--error" role="alert">
            Undangan masih draf. Ubah status ke “Terbit” di panel Publikasi agar tamu bisa membuka tautannya.
          </p>
        )}
        {feedback && (
          <p className="adm-notice adm-notice--ok" role="status">
            {feedback}
          </p>
        )}

        <div className="adm-form-grid">
          <Field label="Daftar nama tamu" hint="Satu nama per baris. Baris kosong diabaikan.">
            <textarea
              className="adm-textarea"
              rows={7}
              value={namesInput}
              onChange={(event) => setNamesInput(event.target.value)}
              placeholder={'Angelina Risa Gramida\nRaka Pradana\nNida Maulana'}
              spellCheck={false}
            />
          </Field>
          <Field label="Teks pesan" hint="Gunakan {nama}, {acara}, dan {tautan}.">
            <textarea
              className="adm-textarea adm-textarea--code"
              rows={7}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              spellCheck={false}
            />
          </Field>
        </div>

        <div>
          <p className="adm-field__label">Contoh ucapan</p>
          <div className="adm-share-templates" role="group" aria-label="Contoh ucapan">
            {TEMPLATES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`adm-share-chip${item.id === templateId ? ' is-active' : ''}`}
                aria-pressed={item.id === templateId}
                onClick={() => {
                  setTemplateId(item.id);
                  setMessage(item.message);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="adm-share-head">
          <span>
            <strong>{guests.length}</strong> tamu
          </span>
          <code className="adm-code">{baseUrl}</code>
        </div>

        {guests[0] ? (
          <div className="adm-share-preview">
            <p className="adm-eyebrow">Pratinjau untuk {guests[0].name}</p>
            <p className="adm-share-preview__text">{guests[0].text}</p>
          </div>
        ) : (
          <p className="adm-note">
            Belum ada nama tamu. Tambahkan minimal satu nama untuk membuat tautan undangan.
          </p>
        )}

        {guests.length > 0 && (
          <ul className="adm-share-guests">
            {guests.map((guest) => (
              <li key={guest.name} className="adm-share-guest">
                <div className="adm-share-guest__info">
                  <strong>{guest.name}</strong>
                  <code>{guest.link}</code>
                </div>
                <div className="adm-share-guest__actions">
                  <a
                    className="adm-btn adm-btn--dark adm-btn--sm"
                    href={whatsappLink('', guest.text)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle size={14} /> Kirim
                  </a>
                  <button
                    type="button"
                    className="adm-btn adm-btn--ghost adm-btn--sm"
                    onClick={() => void copy(guest.text, `Pesan untuk ${guest.name} tersalin.`)}
                  >
                    <Clipboard size={14} /> Salin
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
