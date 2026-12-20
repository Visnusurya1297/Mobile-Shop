import { useEffect, useState } from 'react';
import { useSettings } from '../context';
import { Alert, PageHead } from '../ui';

const blank = {
  shopName: '',
  address: '',
  phone: '',
  email: '',
  gstin: '',
  thankYouMessage: '',
  logoUrl: '',
};

export default function Settings() {
  const { settings, save } = useSettings();
  const [form, setForm] = useState(blank);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings) {
      setForm({
        shopName: settings.shopName || '',
        address: settings.address || '',
        phone: settings.phone || '',
        email: settings.email || '',
        gstin: settings.gstin || '',
        thankYouMessage: settings.thankYouMessage || '',
        logoUrl: settings.logoUrl || '',
      });
    }
  }, [settings]);

  function setField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function saveShop(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await save(form);
      setMessage('Shop details saved. They will show on the next bill.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }


  return (
    <section className="settings-layout">
      <PageHead title="Shop settings" text="These details are printed on every customer bill." />
      <Alert message={error} />
      {message ? <div className="success">{message}</div> : null}
      <form className="panel stack" onSubmit={saveShop}>
        <label>
          Shop name
          <input value={form.shopName} onChange={(event) => setField('shopName', event.target.value)} required />
        </label>
        <label>
          Address
          <textarea rows="3" value={form.address} onChange={(event) => setField('address', event.target.value)} />
        </label>
        <div className="two">
          <label>
            Phone
            <input value={form.phone} onChange={(event) => setField('phone', event.target.value)} />
          </label>
          <label>
            Email
            <input type="email" value={form.email} onChange={(event) => setField('email', event.target.value)} />
          </label>
        </div>
        <label>
          GSTIN
          <input value={form.gstin} onChange={(event) => setField('gstin', event.target.value)} />
        </label>
        <label>
          Shop logo
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            if (file.size > 2 * 1024 * 1024) { setError('Logo must be 2 MB or smaller'); return; }
            const reader = new FileReader();
            reader.onload = () => setField('logoUrl', String(reader.result || ''));
            reader.readAsDataURL(file);
          }} />
          <span className="hint">Upload PNG, JPG, WEBP or SVG · max 2 MB. Printed at the top of portrait invoices.</span>
          {form.logoUrl ? <img src={form.logoUrl} alt="Shop logo preview" style={{ width: 92, height: 72, objectFit: 'contain', border: '1px solid var(--line)', borderRadius: 12, padding: 6 }} /> : null}
        </label>
        <label>
          Thank-you message
          <textarea rows="2" value={form.thankYouMessage} onChange={(event) => setField('thankYouMessage', event.target.value)} />
        </label>
        <div className="form-actions">
          <button className="btn primary" type="submit" disabled={saving}>
            Save shop details
          </button>
        </div>
      </form>


    </section>
  );
}
