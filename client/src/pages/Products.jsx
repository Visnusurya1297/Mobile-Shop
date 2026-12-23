import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { inr } from '../format';
import { Alert, Empty, Modal, PageHead, StockBadge } from '../ui';

const categories = ['Mobile', 'Tablet', 'Audio', 'Accessory', 'Smartwatch', 'Spare'];

function blankVariant() {
  return { name: '', price: '', taxPercent: 18, stock: 0 };
}

function blankForm() {
  return { name: '', brand: '', category: 'Mobile', variants: [blankVariant()] };
}

export default function Products() {
  const [products, setProducts] = useState([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [confirmProduct, setConfirmProduct] = useState(null);

  async function load() {
    const rows = await api('/api/products');
    setProducts(rows);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  const categoriesInUse = useMemo(() => ['All', ...new Set(products.map((product) => product.category).filter(Boolean))], [products]);

  const visible = products.filter((product) => {
    const haystack = `${product.name} ${product.brand} ${product.category} ${product.variants.map((variant) => variant.name).join(' ')}`.toLowerCase();
    const matchesQuery = haystack.includes(query.trim().toLowerCase());
    const matchesCategory = category === 'All' || product.category === category;
    return matchesQuery && matchesCategory;
  });

  function editProduct(product) {
    setError('');
    setForm({
      _id: product._id,
      name: product.name,
      brand: product.brand,
      category: product.category,
      variants: product.variants.map((variant) => ({
        _id: variant._id,
        name: variant.name,
        price: variant.price,
        taxPercent: variant.taxPercent,
        stock: variant.stock,
      })),
    });
  }

  function updateVariant(index, field, value) {
    setForm((current) => {
      const variants = current.variants.map((variant, itemIndex) =>
        itemIndex === index ? { ...variant, [field]: value } : variant
      );
      return { ...current, variants };
    });
  }

  async function saveProduct(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      name: form.name,
      brand: form.brand,
      category: form.category,
      variants: form.variants.map((variant) => ({
        ...variant,
        price: Number(variant.price),
        taxPercent: Number(variant.taxPercent),
        stock: Number(variant.stock),
      })),
    };
    try {
      if (form._id) await api(`/api/products/${form._id}`, { method: 'PUT', body: JSON.stringify(payload) });
      else await api('/api/products', { method: 'POST', body: JSON.stringify(payload) });
      setForm(null);
      await load();
      setToast(form._id ? 'Product updated successfully' : 'Product created successfully');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function removeProduct(product) {
    setError('');
    try {
      await api(`/api/products/${product._id}`, { method: 'DELETE' });
      await load();
      setToast(`${product.name} removed successfully`);
    } catch (err) {
      setError(err.message);
    } finally { setConfirmProduct(null); }
  }

  return (
    <section>
      <PageHead title="Products" text="Add phones and accessories with each variant, price, and tax.">
        <button
          className="btn primary"
          type="button"
          onClick={() => {
            setError('');
            setForm(blankForm());
          }}
        >
          Add product
        </button>
      </PageHead>
      {!form ? <Alert message={error} /> : null}
      <div className="toolbar">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" />
        <div className="chips">
          {categoriesInUse.map((item) => (
            <button key={item} className={item === category ? 'chip active' : 'chip'} type="button" onClick={() => setCategory(item)}>
              {item}
            </button>
          ))}
        </div>
      </div>
      {visible.length === 0 ? (
        <Empty title="No products" text="Add a product with its storage, colour, or other variants." />
      ) : (
        <div className="product-grid">
          {visible.map((product) => (
            <article className="card" key={product._id}>
              <div className="card-top">
                <div>
                  <p className="eyebrow">{product.category}</p>
                  <h2>{product.name}</h2>
                  <p className="muted">{product.brand || 'No brand'}</p>
                </div>
                <div className="row-actions">
                  <button className="btn ghost" type="button" onClick={() => editProduct(product)}>
                    Edit
                  </button>
                  <button className="btn danger" type="button" onClick={() => setConfirmProduct(product)}>
                    Delete
                  </button>
                </div>
              </div>
              <ul className="variant-list">
                {product.variants.map((variant) => (
                  <li key={variant._id}>
                    <span>
                      <strong>{variant.name}</strong>
                      <small>
                        {inr(variant.price)} incl. {variant.taxPercent}% tax
                      </small>
                    </span>
                    <StockBadge stock={variant.stock} />
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}

      {toast ? <div className="toast-stack"><div className="toast-card success">{toast}<button className="icon-btn" type="button" aria-label="Dismiss" onClick={() => setToast('')}>×</button></div></div> : null}
      {confirmProduct ? <div className="toast-stack"><div className="toast-card confirm"><strong>Delete product?</strong><p>Remove {confirmProduct.name}? Old bills will stay as they are.</p><div className="toast-actions"><button className="btn ghost" type="button" onClick={() => setConfirmProduct(null)}>Cancel</button><button className="btn danger" type="button" onClick={() => removeProduct(confirmProduct)}>Delete</button></div></div></div> : null}
      {form ? (
        <Modal title={form._id ? 'Edit product' : 'Add product'} onClose={() => setForm(null)}>
          <form className="stack" onSubmit={saveProduct}>
            <Alert message={error} />
            <label>
              Product name
              <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
            </label>
            <div className="two">
              <label>
                Brand
                <input value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} />
              </label>
              <label>
                Category
                <input
                  list="categories"
                  value={form.category}
                  onChange={(event) => setForm({ ...form, category: event.target.value })}
                />
                <datalist id="categories">
                  {categories.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </label>
            </div>
            <div className="variant-editor">
              <div className="panel-head">
                <h2>Variants and prices</h2>
                <button className="btn ghost" type="button" onClick={() => setForm({ ...form, variants: [...form.variants, blankVariant()] })}>
                  Add variant
                </button>
              </div>
              {form.variants.map((variant, index) => (
                <div className="variant-form" key={variant._id || index}>
                  <label>
                    Variant
                    <input
                      value={variant.name}
                      placeholder="128GB Black"
                      onChange={(event) => updateVariant(index, 'name', event.target.value)}
                      required
                    />
                  </label>
                  <label>
                    Price incl. tax
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={variant.price}
                      onChange={(event) => updateVariant(index, 'price', event.target.value)}
                      required
                    />
                  </label>
                  <label>
                    Tax %
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={variant.taxPercent}
                      onChange={(event) => updateVariant(index, 'taxPercent', event.target.value)}
                      required
                    />
                  </label>
                  <label>
                    Stock
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={variant.stock}
                      onChange={(event) => updateVariant(index, 'stock', event.target.value)}
                      required
                    />
                  </label>
                  {form.variants.length > 1 ? (
                    <button
                      className="btn ghost remove"
                      type="button"
                      onClick={() =>
                        setForm({ ...form, variants: form.variants.filter((_, itemIndex) => itemIndex !== index) })
                      }
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
            <p className="hint">Enter the price the customer pays. Tax is shown separately on the bill.</p>
            <div className="form-actions">
              <button className="btn ghost" type="button" onClick={() => setForm(null)}>
                Cancel
              </button>
              <button className="btn primary" type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save product'}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </section>
  );
}
