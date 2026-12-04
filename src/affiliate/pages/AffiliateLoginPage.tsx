import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, Store } from 'lucide-react';
import { login, logout, type AdminSession } from '../../admin/auth';

export function AffiliateLoginPage({ onLogin }: { onLogin: (session: AdminSession) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await login(email, password);
    if (!result.ok || !result.session) {
      setBusy(false);
      setError(result.error || 'Tidak bisa masuk.');
      return;
    }
    if (result.session.role !== 'affiliate') {
      await logout();
      setBusy(false);
      setError('Akun ini bukan akun affiliate. Gunakan halaman login dashboard yang sesuai.');
      return;
    }
    setBusy(false);
    onLogin(result.session);
  };

  return (
    <div className="adm-login">
      <aside className="adm-login__art">
        <Link to="/" className="adm-wordmark adm-wordmark--light">
          bydreamy
        </Link>
        <div className="adm-login__art-copy">
          <p className="adm-eyebrow">Affiliate Studio</p>
          <h1>
            Jual undangan, <em>kelola tokomu.</em>
          </h1>
          <p>
            Dashboard khusus mitra bydreamy untuk mengatur harga jual, memantau pesanan pelanggan, dan melihat
            komisi yang perlu dibayarkan.
          </p>
          <ul>
            <li>
              <Store size={15} /> Storefront sendiri di /a/namatoko
            </li>
            <li>
              <ShieldCheck size={15} /> Pesanan dan komisi tercatat otomatis
            </li>
          </ul>
        </div>
      </aside>

      <main className="adm-login__panel">
        <form className="adm-login__form" onSubmit={submit}>
          <p className="adm-eyebrow">Mitra bydreamy</p>
          <h2>Masuk ke Dashboard Affiliate</h2>
          <p className="adm-login__lead">Gunakan akun affiliate yang dibuatkan admin.</p>

          {error && (
            <div className="adm-alert adm-alert--error" role="alert">
              {error}
            </div>
          )}

          <label className="adm-input">
            <span>Email</span>
            <div className="adm-input__shell">
              <Mail size={16} />
              <input
                type="email"
                value={email}
                autoComplete="username"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nama@email.com"
                required
              />
            </div>
          </label>

          <label className="adm-input">
            <span>Password</span>
            <div className="adm-input__shell">
              <Lock size={16} />
              <input
                type={show ? 'text' : 'password'}
                value={password}
                autoComplete="current-password"
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                required
              />
              <button
                type="button"
                className="adm-input__eye"
                onClick={() => setShow((value) => !value)}
                aria-label={show ? 'Sembunyikan password' : 'Lihat password'}
                aria-pressed={show}
              >
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          <p className="adm-login__hint">Lupa password? Hubungi admin untuk tautan aktivasi baru.</p>

          <button type="submit" className="adm-btn adm-btn--dark adm-btn--block" disabled={busy}>
            {busy ? 'Memeriksa…' : 'Masuk Dashboard'} <ArrowRight size={16} />
          </button>

          <Link to="/" className="adm-login__back">
            ← Kembali ke website
          </Link>
        </form>
      </main>
    </div>
  );
}
