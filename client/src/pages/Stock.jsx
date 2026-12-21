import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context';
import { Alert, Empty, PageHead, PageLoader, StockBadge } from '../ui';

export default function Stock() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'superadmin';
  const [products, setProducts] = useState([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [drafts, setDrafts] = useState({});
  async function load() {
    setLoading(true);
    try { setProducts(await api('/api/products')); setError(''); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);
  const rows = useMemo(() => products.flatMap((product) => (product.variants || [])
    .filter((variant) => `${product.name} ${product.brand} ${variant.name}`.toLowerCase().includes(query.trim().toLowerCase()))
    .map((variant) => ({ product, variant }))), [products, query]);
  const total = rows.reduce((sum, row) => sum + Number(row.variant.stock || 0), 0);
  async function saveStock(product, variant) {
    const key = `${product._id}:${variant._id}`;
    const stock = Number(drafts[key] ?? variant.stock);
    if (!Number.isInteger(stock) || stock < 0 || stock > 100000) { setError('Enter a whole stock number between 0 and 100000.'); return; }
    setSavingId(key); setError('');
    try {
      const updated = await api(`/api/products/${product._id}/stock`, { method: 'PATCH', body: JSON.stringify({ variantId: variant._id, stock }) });
      setProducts((current) => current.map((item) => item._id === updated._id ? updated : item));
      setDrafts((current) => { const next = { ...current }; delete next[key]; return next; });
    } catch (err) { setError(err.message); } finally { setSavingId(''); }
  }
  return <section>
    <PageHead title="Stock overview" text={isSuperAdmin ? 'Manage inventory quantities across every product variant.' : 'Live inventory visibility. Stock quantities are view-only for admin accounts.'} />
    <Alert message={error} />
    <div className="stats">
      <article className="stat"><span>Variants</span><strong>{rows.length}</strong></article>
      <article className="stat"><span>Units available</span><strong>{total}</strong></article>
      <article className="stat"><span>Low stock</span><strong>{rows.filter(x => x.variant.stock <= 3).length}</strong></article>
      <article className="stat"><span>Out of stock</span><strong>{rows.filter(x => x.variant.stock === 0).length}</strong></article>
    </div>
    <div className="toolbar"><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search product, brand or variant…" /></div>
    <div className="panel inventory-panel">
      <div className="panel-head"><h2>Inventory list</h2><span className="chip static">{isSuperAdmin ? 'Editable stock' : 'View only'}</span></div>
      {loading ? <PageLoader label="Loading inventory…" /> : rows.length === 0 ? <Empty title="No matching stock" text="Try a different search." /> : rows.map(({ product, variant }) => {
        const key = `${product._id}:${variant._id}`;
        return <div className="stock-row" key={key}><div className="stock-product"><strong>{product.name}</strong><small>{product.brand} · {variant.name}</small></div><StockBadge stock={variant.stock} />{isSuperAdmin ? <div className="stock-edit"><input aria-label={`Stock quantity for ${product.name} ${variant.name}`} type="number" min="0" max="100000" step="1" value={drafts[key] ?? variant.stock} onChange={(e) => setDrafts((old) => ({ ...old, [key]: e.target.value }))} /><button className="btn primary" type="button" disabled={savingId === key || Number(drafts[key] ?? variant.stock) === variant.stock} onClick={() => saveStock(product, variant)}>{savingId === key ? 'Saving…' : 'Save'}</button></div> : <strong>{variant.stock} units</strong>}</div>;
      })}
    </div>
  </section>;
}
