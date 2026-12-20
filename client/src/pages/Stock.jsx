import { useEffect, useState } from 'react';
import { api } from '../api';
import { Alert, Empty, PageHead, StockBadge } from '../ui';

export default function Stock() {
  const [products, setProducts] = useState([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { api('/api/products').then(setProducts).catch((err) => setError(err.message)); }, []);
  const rows = products.flatMap((product) => product.variants
    .filter((variant) => `${product.name} ${variant.name}`.toLowerCase().includes(query.trim().toLowerCase()))
    .map((variant) => ({ product, variant })));
  const total = rows.reduce((sum, row) => sum + row.variant.stock, 0);
  return <section>
    <PageHead title="Stock overview" text="Live inventory visibility. Stock quantities are view-only for admin accounts." />
    <Alert message={error} />
    <div className="stats">
      <article className="stat"><span>Variants</span><strong>{rows.length}</strong></article>
      <article className="stat"><span>Units available</span><strong>{total}</strong></article>
      <article className="stat"><span>Low stock</span><strong>{rows.filter(x => x.variant.stock <= 3).length}</strong></article>
      <article className="stat"><span>Out of stock</span><strong>{rows.filter(x => x.variant.stock === 0).length}</strong></article>
    </div>
    <div className="toolbar"><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search product, brand or variant…" /></div>
    <div className="panel inventory-panel">
      <div className="panel-head"><h2>Inventory list</h2><span className="chip static">View only</span></div>
      {rows.length === 0 ? <Empty title="No matching stock" text="Try a different search." /> : rows.map(({product, variant}) =>
        <div className="stock-row" key={variant._id}><div><strong>{product.name}</strong><small>{product.brand} · {variant.name}</small></div><StockBadge stock={variant.stock} /><strong>{variant.stock} units</strong></div>)}
    </div>
  </section>;
}
