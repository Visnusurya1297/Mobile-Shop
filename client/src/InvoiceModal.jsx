import { useEffect } from 'react';
import { inr, when } from './format';
import { useSettings } from './context';

export default function InvoiceModal({ bill, autoPrint = false, onClose }) {
  const { settings } = useSettings();

  useEffect(() => {
    if (!autoPrint) return undefined;
    const timer = setTimeout(() => window.print(), 300);
    return () => clearTimeout(timer);
  }, [autoPrint]);

  if (!bill) return null;
  const shop = settings || {};

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal invoice-modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-head no-print">
          <h2>{bill.billNo}</h2>
          <div className="row-actions">
            <button className="btn primary" type="button" onClick={() => window.print()}>
              Print bill
            </button>
            <button className="icon-btn" type="button" onClick={onClose} aria-label="Close">
              ×
            </button>
          </div>
        </div>
        <article className="print-sheet">
          <header className="invoice-head">
            <div>
              <p className="eyebrow">Tax invoice</p>
              <h2>{shop.shopName || 'Mobile Shop'}</h2>
              {shop.address ? <p className="pre">{shop.address}</p> : null}
              <p className="muted">
                {[shop.phone && `Phone: ${shop.phone}`, shop.email].filter(Boolean).join(' · ')}
              </p>
              {shop.gstin ? <p className="muted">GSTIN: {shop.gstin}</p> : null}
            </div>
            <div className="invoice-meta">
              <p>
                <span>Bill no</span>
                <strong>{bill.billNo}</strong>
              </p>
              <p>
                <span>Date</span>
                <strong>{when(bill.createdAt)}</strong>
              </p>
              <p>
                <span>Payment</span>
                <strong>{bill.paymentMode}</strong>
              </p>
            </div>
          </header>

          <section className="party">
            <p className="eyebrow">Customer</p>
            <strong>{bill.customer.name}</strong>
            <p>{bill.customer.phone}</p>
            {bill.customer.address ? <p className="pre">{bill.customer.address}</p> : null}
          </section>

          <div className="invoice-scroll">
            <table className="invoice-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="num">Qty</th>
                  <th className="num">Price incl. tax</th>
                  <th className="num">Taxable</th>
                  <th className="num">Tax</th>
                  <th className="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {bill.items.map((item, index) => (
                  <tr key={`${item.variantId || index}`}>
                    <td>
                      <strong>{item.productName}</strong>
                      <span>{item.variantName} · {item.taxPercent}% tax</span>
                      {(item.mobileWarrantyMonths || item.batteryWarrantyMonths) ? (
                        <span className="invoice-warranty">Warranty: Mobile {item.mobileWarrantyMonths || 0} mo · Battery {item.batteryWarrantyMonths || 0} mo</span>
                      ) : <span className="invoice-warranty">No warranty selected</span>}
                    </td>
                    <td className="num">{item.qty}</td>
                    <td className="num">{inr(item.price)}</td>
                    <td className="num">{inr(item.taxable)}</td>
                    <td className="num">{inr(item.taxAmount)}</td>
                    <td className="num">{inr(item.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="totals">
            <p>
              <span>Taxable value</span>
              <strong>{inr(bill.subtotal)}</strong>
            </p>
            <p>
              <span>Tax</span>
              <strong>{inr(bill.taxTotal)}</strong>
            </p>
            <p className="grand">
              <span>Grand total</span>
              <strong>{inr(bill.total)}</strong>
            </p>
            <p>
              <span>Mode of payment</span>
              <strong>{bill.paymentMode}</strong>
            </p>
          </div>

          <p className="thanks">{shop.thankYouMessage || 'Thank you for shopping with us.'}</p>
        </article>
      </div>
    </div>
  );
}
