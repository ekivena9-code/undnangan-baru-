import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Copy, KeyRound, Plus, ShieldCheck, Trash2, UserCog } from 'lucide-react';
import {
  createManagedUser,
  deleteManagedUser,
  listManagedUsers,
  resetManagedUserPassword,
  updateManagedUser,
  type ManagedUser,
} from '../../services/managedUsers';
import { ConfirmButton, Field, Modal, PageHeader, StatusPill } from '../ui';
import { dateTime } from '../../utils/format';

const blank = { name: '', email: '', role: 'editor' as ManagedUser['role'] };

export function UsersPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [form, setForm] = useState(blank);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activationLink, setActivationLink] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setUsers(await listManagedUsers());
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Daftar akun tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const startCreate = () => {
    setEditing(null);
    setForm(blank);
    setActivationLink(null);
    setNotice(null);
    setError(null);
    setOpen(true);
  };

  const openEdit = (user: ManagedUser) => {
    setEditing(user);
    setForm({ name: user.name, email: user.email, role: user.role });
    setActivationLink(null);
    setNotice(null);
    setError(null);
    setOpen(true);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    setBusyId('form');
    setError(null);
    setNotice(null);
    setActivationLink(null);
    try {
      const result = editing
        ? await updateManagedUser(editing.id, { name: form.name.trim(), email: form.email.trim(), role: form.role })
        : await createManagedUser({ name: form.name.trim(), email: form.email.trim(), role: form.role });
      if (result.activation_link) setActivationLink(result.activation_link);
      setNotice(editing ? 'Akun diperbarui.' : result.created ? 'Akun dibuat.' : 'Akun sudah ada; metadata diperbarui.');
      setOpen(false);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Akun tidak dapat disimpan.');
    } finally {
      setBusyId(null);
    }
  };

  const changeRole = async (user: ManagedUser, role: ManagedUser['role']) => {
    if (role === user.role) return;
    setBusyId(user.id);
    setError(null);
    try {
      await updateManagedUser(user.id, { role });
      setNotice(`Peran ${user.name} diubah menjadi ${role}.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Peran tidak dapat diubah.');
    } finally {
      setBusyId(null);
    }
  };

  const toggleStatus = async (user: ManagedUser) => {
    const status = user.status === 'active' ? 'inactive' : 'active';
    if (status === 'inactive' && !window.confirm(`Nonaktifkan akses ${user.name}?`)) return;
    setBusyId(user.id);
    setError(null);
    try {
      await updateManagedUser(user.id, { status });
      setNotice(status === 'active' ? `${user.name} dapat masuk kembali.` : `${user.name} tidak dapat masuk.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Status tidak dapat diubah.');
    } finally {
      setBusyId(null);
    }
  };

  const resetPassword = async (user: ManagedUser) => {
    setBusyId(user.id);
    setError(null);
    setNotice(null);
    setActivationLink(null);
    try {
      const result = await resetManagedUserPassword(user.id);
      if (result.activation_link) setActivationLink(result.activation_link);
      setNotice(result.email_sent ? 'Tautan reset dikirim ke email.' : 'Tautan reset siap disalin.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Tautan reset tidak dapat dibuat.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="adm-page">
      <PageHeader
        eyebrow="Sistem"
        title="Pengguna"
        description="Kelola akun login dashboard: undang pengguna, atur peran, reset password, dan nonaktifkan akses. Akun affiliate dikelola di menu Affiliate."
        actions={
          <button type="button" className="adm-btn adm-btn--dark" onClick={startCreate}>
            <Plus size={15} /> Pengguna Baru
          </button>
        }
      />

      {notice && <p className="adm-notice adm-notice--ok" role="status">{notice}</p>}
      {error && <p className="adm-notice adm-notice--error" role="alert">{error}</p>}
      {activationLink && (
        <div className="adm-alert adm-alert--success">
          <span>Tautan aktivasi/reset password:</span>
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => void navigator.clipboard.writeText(activationLink)}>
            <Copy size={14} /> Salin tautan
          </button>
        </div>
      )}

      <div className="adm-grid adm-grid--3">
        <div className="adm-role-card">
          <ShieldCheck size={20} />
          <h3>Admin</h3>
          <p>Akses penuh ke seluruh halaman, pesanan, pengaturan, dan pengguna.</p>
          <span>{users.filter((user) => user.role === 'admin').length} akun</span>
        </div>
        <div className="adm-role-card">
          <UserCog size={20} />
          <h3>Editor</h3>
          <p>Dapat mengelola undangan yang ditugaskan, buku tamu, dan check-in tanpa mengubah pengguna.</p>
          <span>{users.filter((user) => user.role === 'editor').length} akun</span>
        </div>
        <div className="adm-role-card">
          <UserCog size={20} />
          <h3>Viewer</h3>
          <p>Hanya dapat melihat data dan preview, tanpa menyimpan perubahan.</p>
          <span>{users.filter((user) => user.role === 'viewer').length} akun</span>
        </div>
      </div>

      <section className="adm-panel">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Pengguna</th>
                <th>Peran</th>
                <th>Status</th>
                <th>Login terakhir</th>
                <th className="is-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className="adm-person">
                      <span className="adm-avatar adm-avatar--sm">{user.name.slice(0, 1)}</span>
                      <div>
                        <strong>{user.name}</strong>
                        <small>{user.email}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <select
                      className="adm-select adm-select--sm"
                      value={user.role}
                      disabled={busyId === user.id}
                      onChange={(event) => void changeRole(user, event.target.value as ManagedUser['role'])}
                    >
                      <option value="admin">Admin</option>
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="adm-status-btn"
                      disabled={busyId === user.id}
                      onClick={() => void toggleStatus(user)}
                      title="Klik untuk mengganti status"
                    >
                      <StatusPill status={user.status} />
                    </button>
                  </td>
                  <td className="adm-muted">{user.lastLogin ? dateTime(user.lastLogin) : 'Belum masuk'}</td>
                  <td className="is-right">
                    <div className="adm-actions">
                      <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => openEdit(user)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="adm-icon-btn"
                        title="Kirim tautan reset password"
                        disabled={busyId === user.id}
                        onClick={() => void resetPassword(user)}
                      >
                        <KeyRound size={15} />
                      </button>
                      <ConfirmButton
                        className="adm-icon-btn adm-icon-btn--danger"
                        message={`Hapus akun "${user.name}"? Tindakan ini tidak dapat dibatalkan.`}
                        onConfirm={() => void deleteManagedUser(user.id).then(load).catch((cause) => setError(cause instanceof Error ? cause.message : 'Akun tidak dapat dihapus.'))}
                      >
                        <Trash2 size={15} />
                      </ConfirmButton>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && users.length === 0 ? (
                <tr><td colSpan={5} className="adm-muted">Belum ada akun. Klik “Pengguna Baru” untuk mengundang.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={open}
        title={editing ? 'Edit pengguna' : 'Pengguna baru'}
        description="Akun dibuat di Supabase Auth. Tautan aktivasi akan muncul setelah disimpan."
        onClose={() => setOpen(false)}
        footer={
          <>
            <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setOpen(false)}>
              Batal
            </button>
            <button type="submit" form="managed-user-form" className="adm-btn adm-btn--dark" disabled={busyId === 'form'}>
              {busyId === 'form' ? 'Menyimpan…' : editing ? 'Simpan' : 'Tambahkan'}
            </button>
          </>
        }
      >
        <form id="managed-user-form" className="adm-form-grid" onSubmit={(event) => void submit(event)}>
          <Field label="Nama">
            <input className="adm-input-plain" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          </Field>
          <Field label="Email">
            <input type="email" className="adm-input-plain" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
          </Field>
          <Field label="Peran">
            <select
              className="adm-select"
              value={form.role}
              onChange={(event) => setForm({ ...form, role: event.target.value as ManagedUser['role'] })}
            >
              <option value="admin">Admin</option>
              <option value="editor">Editor</option>
              <option value="viewer">Viewer</option>
            </select>
          </Field>
        </form>
      </Modal>
    </div>
  );
}
