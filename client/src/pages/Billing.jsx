import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { inr, roundMoney, splitTax } from '../format';
import { Alert, Empty, PageHead, PageLoader, StockBadge } from '../ui';
import InvoiceModal from '../InvoiceModal';

const payments = ['Cash', 'UPI', 'Card', 'Bank Transfer'];
const warrantyOptions = [0, 3, 6, 12, 18, 24];
const warrantyLabel = (months) => months ? `${months} months` : 'No warranty';

export default function Billing() {
  const [products, setProducts] = useState([]);
  const [query, setQuery] = useState('');
  const [lines, setLines] = useState([]);
  const [customer, setCustomer] = useState({ name: '', phone: '', address: '' });
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [bill, setBill] = useState(null);
  const [autoPrint, setAutoPrint] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(true);

  useEffect(() => {
    api('/api/products').then(setProducts).catch((err) => setError(err.message)).finally(() => setLoadingProducts(false));
  }, []);

  const visible = products.filter((product) => {
    const text = `${product.name} ${product.brand} ${product.category} ${product.variants.map((variant) => variant.name).join(' ')}`.toLowerCase();
    return text.includes(query.trim().toLowerCase());
  });

  function addVariant(product, variant) {
    if (variant.stock <= 0) return;
    setLines((current) => {
      const index = current.findIndex((line) => line.variantId === variant._id);
      if (index >= 0) {
        const next = [...current];
        next[index] = { ...next[index], qty: Math.min(variant.stock, next[index].qty + 1) };
        return next;
      }
      return [
        ...current,
        {
          productId: product._id,
          variantId: variant._id,
          productName: product.name,
          variantName: variant.name,
          price: variant.price,
          taxPercent: variant.taxPercent,
          stock: variant.stock,
          qty: 1,
          mobileWarrantyMonths: 0,
          batteryWarrantyMonths: 0,
        },
      ];
    });
  }

  const totals = useMemo(() => {
    return lines.reduce(
      (sum, line) => {
        const amounts = splitTax(line.price, line.qty, line.taxPercent);
        sum.taxable = roundMoney(sum.taxable + amounts.taxable);
        sum.tax = roundMoney(sum.tax + amounts.tax);
        sum.gross = roundMoney(sum.gross + amounts.gross);
        return sum;
      },
      { taxable: 0, tax: 0, gross: 0 }
    );
  }, [lines]);

  async function generate(printAfter) {
    setSaving(true);
    setError('');
    try {
      const created = await api('/api/bills', {
        method: 'POST',
        body: JSON.stringify({
          customer,
          paymentMode,
          items: lines.map((line) => ({
            productId: line.productId, variantId: line.variantId, qty: line.qty,
            mobileWarrantyMonths: line.mobileWarrantyMonths,
            batteryWarrantyMonths: line.batteryWarrantyMonths,
          })),
        }),
      });
      setBill(created);
      setAutoPrint(printAfter);
      setLines([]);
      setCustomer({ name: '', phone: '', address: '' });
      setProducts(await api('/api/products'));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <PageHead title="Create invoice" text="Build a bill, attach warranty coverage and checkout in one place." />
      <Alert message={error} />
      <div className="billing-layout billing-workspace">
        <div className="panel catalog-panel">
          <div className="billing-panel-heading"><div><span className="section-kicker">PRODUCT LIBRARY</span><h2>Choose a device</h2></div><span className="catalog-count">{visible.length} products</span></div>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search product or variant" />
          <div className="catalog">
            {loadingProducts ? <PageLoader label="Loading product catalogue…" /> : null}
            {!loadingProducts && visible.length === 0 ? <Empty title="No matching products" text="Try another name, or add the product first." /> : null}
            {!loadingProducts && visible.map((product) => (
              <article key={product._id} className="catalog-item">
                <div>
                  <strong>{product.name}</strong>
                  <small>
                    {product.brand} · {product.category}
                  </small>
                </div>
                <div className="choice-list">
                  {product.variants.map((variant) => (
                    <button
                      key={variant._id}
                      className="choice"
                      type="button"
                      disabled={variant.stock <= 0}
                      onClick={() => addVariant(product, variant)}
                    >
                      <span>
                        <b>{variant.name}</b>
                        <small>{inr(variant.price)} incl. tax</small>
                      </span>
                      <StockBadge stock={variant.stock} />
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="panel bill-panel">
          <div className="billing-panel-heading"><div><span className="section-kicker">CHECKOUT</span><h2>Bill details</h2></div><span className="secure-pill">● Ready</span></div>
          <h2 className="subheading">Customer details</h2>
          <div className="stack tight">
            <label>
              Name
              <input value={customer.name} onChange={(event) => setCustomer({ ...customer, name: event.target.value })} />
            </label>
            <label>
              Phone
              <input value={customer.phone} onChange={(event) => setCustomer({ ...customer, phone: event.target.value })} />
            </label>
            <label>
              Address
              <textarea
                rows="2"
                value={customer.address}
                onChange={(event) => setCustomer({ ...customer, address: event.target.value })}
              />
            </label>
            <label>
              Payment mode
              <select value={paymentMode} onChange={(event) => setPaymentMode(event.target.value)}>
                {payments.map((mode) => (
                  <option key={mode}>{mode}</option>
                ))}
              </select>
            </label>
          </div>

          <h2 className="subheading items-heading">Invoice items <span>{lines.length} selected</span></h2>
          {lines.length === 0 ? <p className="muted">No items yet. Tap a variant to add it.</p> : null}
          {lines.map((line) => {
            const amounts = splitTax(line.price, line.qty, line.taxPercent);
            return (
              <div className="line" key={line.variantId}>
                <div>
                  <strong>{line.productName}</strong>
                  <small>
                    {line.variantName} · {inr(line.price)} · tax {inr(amounts.tax)}
                  </small>
                </div>
                <div className="qty">
                  <button type="button" aria-label="Decrease quantity" onClick={() => setLines(lines.map((item) => (item.variantId === line.variantId ? { ...item, qty: Math.max(1, item.qty - 1) } : item)))}>−</button>
                  <span>{line.qty}</span>
                  <button type="button" aria-label="Increase quantity" onClick={() => setLines(lines.map((item) => item.variantId === line.variantId ? { ...item, qty: Math.min(item.stock, item.qty + 1) } : item))}>+</button>
                </div>
                <b>{inr(amounts.gross)}</b>
                <button className="text-btn" type="button" onClick={() => setLines(lines.filter((item) => item.variantId !== line.variantId))}>
                  Remove
                </button>
                <div className="warranty-controls">
                  <label>Mobile warranty
                    <select value={line.mobileWarrantyMonths} onChange={(event) => setLines(lines.map((item) => item.variantId === line.variantId ? { ...item, mobileWarrantyMonths: Number(event.target.value) } : item))}>
                      {warrantyOptions.map((months) => <option key={months} value={months}>{warrantyLabel(months)}</option>)}
                    </select>
                  </label>
                  <label>Battery warranty
                    <select value={line.batteryWarrantyMonths} onChange={(event) => setLines(lines.map((item) => item.variantId === line.variantId ? { ...item, batteryWarrantyMonths: Number(event.target.value) } : item))}>
                      {warrantyOptions.map((months) => <option key={months} value={months}>{warrantyLabel(months)}</option>)}
                    </select>
                  </label>
                </div>
              </div>
            );
          })}

          <div className="totals compact">
            <p>
              <span>Taxable value</span>
              <strong>{inr(totals.taxable)}</strong>
            </p>
            <p>
              <span>Tax</span>
              <strong>{inr(totals.tax)}</strong>
            </p>
            <p className="grand">
              <span>Grand total</span>
              <strong>{inr(totals.gross)}</strong>
            </p>
          </div>
          <div className="form-actions">
            <button className="btn ghost" type="button" disabled={saving || lines.length === 0} onClick={() => generate(false)}>
              {saving ? 'Saving…' : 'Generate bill'}
            </button>
            <button className="btn primary" type="button" disabled={saving || lines.length === 0} onClick={() => generate(true)}>
              Generate and print
            </button>
          </div>
        </div>
      </div>
      {bill ? (
        <InvoiceModal
          bill={bill}
          autoPrint={autoPrint}
          onClose={() => {
            setBill(null);
            setAutoPrint(false);
          }}
        />
      ) : null}
    </section>
  );
}
