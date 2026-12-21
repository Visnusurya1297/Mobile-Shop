import { useEffect, useState } from 'react';
import { api } from '../api';
import { Alert, ConfirmDialog, PageHead, PageLoader } from '../ui';

const modules = [{ id: 'billing', label: 'Generate bills', hint: 'Create invoices and print receipts' },
{ id: 'stock', label: 'View stock', hint: 'Read-only inventory access' },
{ id: 'sales', label: 'Sales details', hint: 'View bills and sales reports' },
{ id: 'password', label: 'Change password', hint: 'Update own login password' }];
export default function Admins() {
    const [admins, setAdmins] = useState([]),
        [form, setForm] = useState({ name: '', email: '', password: '', permissions: ['billing', 'stock', 'sales', 'password'] });
    const [error, setError] = useState(''),
        [message, setMessage] = useState(''),
        [busy, setBusy] = useState(false),
        [loading, setLoading] = useState(true),
        [pendingRemove, setPendingRemove] = useState(null);

    async function load() {
        setLoading(true);
        try { setAdmins(await api('/api/admins')); }
        finally { setLoading(false); }
    }
    useEffect(() => { load().catch(e => setError(e.message)); }, []);

    function toggle(id, perm) {
        setAdmins(old => old.map(a => a._id === id ?
            {
                ...a, permissions: a.permissions.includes(perm) ?
                    a.permissions.filter(x => x !== perm) :
                    [...a.permissions, perm]
            } : a));
    }
    async function savePermissions(admin) {
        try {
            await api(`/api/admins/${admin._id}/permissions`,
                {
                    method: 'PUT',
                    body: JSON.stringify({ permissions: admin.permissions })
                });
            setMessage(`Access updated for ${admin.name}`);
            setError('');
        } catch (e) {
            setError(e.message);
        }
    }
    async function create(e) {
        e.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');
        try {
            await api('/api/admins',
                {
                    method: 'POST',
                    body: JSON.stringify(form)
                });
            setForm({
                name: '',
                email: '',
                password: '',
                permissions: ['billing', 'stock', 'sales', 'password']
            });
            await load();
            setMessage('Admin account created successfully');
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    async function remove() {
        if (!pendingRemove) return;
        try {
            await api(`/api/admins/${pendingRemove._id}`,
                { method: 'DELETE' });
            setPendingRemove(null);
            await load();
            setMessage('Admin access removed.');
        } catch (e) {
            setError(e.message);
            setPendingRemove(null);
        }
    }
       return <section className="settings-layout">
        <PageHead title="Admin access" text="Create staff logins and decide exactly which modules each person can use." />
        <Alert message={error} />{message && <div className="success">{message}</div>}
        <form className="panel stack admin-create" onSubmit={create}>
            <div className="panel-head">
                <div>
                    <span className="section-kicker">NEW TEAM MEMBER</span>
                    <h2>Create admin account</h2>
                </div>
                <span className="secure-pill">Controlled access</span>
            </div>
            <div className="two">
                <label>Full name<input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
                <label>Email address<input required type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
            </div>
            <label>Temporary password<input required minLength="6" type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></label>
            <div>
                <strong>Module permissions</strong>
                <div className="permission-grid">
                    {modules.map(m =>
                        <label className="permission-option" key={m.id}>
                            <input type="checkbox" checked={form.permissions.includes(m.id)} onChange={() => setForm(f => ({ ...f, permissions: f.permissions.includes(m.id) ? f.permissions.filter(x => x !== m.id) : [...f.permissions, m.id] }))} />
                            <span><b>{m.label}</b><small>{m.hint}</small></span>
                        </label>)}
                </div>
            </div>
            <button className="btn primary" disabled={busy}>{busy ? 'Creating…' : 'Create admin'}</button>
        </form>
        <div className="panel">
            <div className="panel-head">
                <h2>Existing admins</h2>
                <span className="chip static">{admins.length} accounts</span>
            </div>
            {loading ?
                <PageLoader label="Loading admin accounts…" /> :
                admins.map(admin => <article className="admin-access-card" key={admin._id}>
                    <div className="admin-access-head">
                        <div>
                            <strong>{admin.name}</strong>
                            <small>{admin.email}</small>
                        </div>
                        <button className="btn danger" type="button" onClick={() => setPendingRemove(admin)}>Remove</button>
                    </div>
                    <div className="permission-grid">
                        {modules.map(m =>
                            <label className="permission-option" key={m.id}>
                                <input type="checkbox" checked={admin.permissions.includes(m.id)} onChange={() => toggle(admin._id, m.id)} />
                                <span><b>{m.label}</b><small>{m.hint}</small></span>
                            </label>)}
                    </div>
                    <button className="btn primary" type="button" onClick={() => savePermissions(admin)}>Save access</button>
                </article>)}
            {!loading && admins.length === 0 &&
                <p className="hint">No staff admin accounts created yet.</p>}
        </div>
        {pendingRemove ?
            <ConfirmDialog
                title="Remove admin access?"
                message={`Remove ${pendingRemove.name}'s admin access? They will no longer be able to sign in.`}
                confirmLabel="Remove admin"
                onCancel={() => setPendingRemove(null)}
                onConfirm={remove}
                danger /> : null}
    </section>;
}
