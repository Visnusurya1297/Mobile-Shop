import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, useSettings } from '../context';
import { Alert } from '../ui';

export default function Login() {
  const { login } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-screen">
      <form className="login-card" onSubmit={onSubmit}>
        <p className="eyebrow">SECURE WORKSPACE</p>
        <h1>{settings?.shopName || 'Mobile Shop Billing'}</h1>
        <p className="lede">Sign in to add products, check stock, and print customer bills.</p>
        <Alert message={error} />
        <label>
          Email
          <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="username" required />
        </label>
        <label>
          Password
          <input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        <button className="btn primary full" type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="hint">Sign in with the credentials provided by your super admin.</p>
      </form>
    </div>
  );
}
