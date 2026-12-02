import { ArrowUpRight, Clock, Instagram, Mail, MapPin, MessageCircle } from 'lucide-react';
import { useDatabase } from '../services/store';

const hours = [
  { day: 'Senin – Jumat', time: '08.00 – 17.00 WIB' },
  { day: 'Sabtu', time: '08.00 – 16.00 WIB' },
  { day: 'Minggu & hari libur', time: 'Tutup (slow response)' },
];

export function ContactUsPage() {
  const db = useDatabase();
  const whatsapp = `https://api.whatsapp.com/send?phone=${db.settings.whatsapp}`;

  return (
    <div className="contact">
      <section className="contact-hero">
        <div className="site-container contact-hero__inner">
          <p className="site-eyebrow">Kontak</p>
          <h1>
            Ada yang bisa <em>kami bantu?</em>
          </h1>
          <p className="contact-hero__lead">
            Tanya desain, minta rekomendasi seri, atau langsung pesan undanganmu. Tim bydreamy membalas lewat WhatsApp
            pada jam operasional.
          </p>
          <a className="site-btn site-btn--dark contact-btn-pill" href={whatsapp} target="_blank" rel="noreferrer">
            <MessageCircle size={16} /> Chat via WhatsApp
          </a>
        </div>
      </section>

      <section className="contact-info">
        <div className="site-container">
          <div className="contact-info__grid">
            <a className="contact-card" href={whatsapp} target="_blank" rel="noreferrer">
              <MessageCircle size={20} />
              <h3>WhatsApp</h3>
              <p>+{db.settings.whatsapp}</p>
              <span>
                Respon tercepat <ArrowUpRight size={13} />
              </span>
            </a>
            <a className="contact-card" href={`mailto:${db.settings.email}`}>
              <Mail size={20} />
              <h3>Email</h3>
              <p>{db.settings.email}</p>
              <span>
                Kerja sama &amp; invoice <ArrowUpRight size={13} />
              </span>
            </a>
            <div className="contact-card">
              <MapPin size={20} />
              <h3>Lokasi</h3>
              <p>{db.settings.address}</p>
              <span>Konsultasi online, 100% remote</span>
            </div>
            <a className="contact-card" href={db.settings.instagram} target="_blank" rel="noreferrer">
              <Instagram size={20} />
              <h3>Instagram</h3>
              <p>@bydreamy</p>
              <span>
                Lihat karya terbaru <ArrowUpRight size={13} />
              </span>
            </a>
          </div>
        </div>
      </section>

      <section className="contact-hours">
        <div className="site-container contact-hours__inner">
          <div>
            <p className="site-eyebrow">Jam Operasional</p>
            <h2>Kapan kami bisa dihubungi.</h2>
          </div>
          <ul>
            {hours.map((item) => (
              <li key={item.day}>
                <span>
                  <Clock size={15} /> {item.day}
                </span>
                <strong>{item.time}</strong>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
