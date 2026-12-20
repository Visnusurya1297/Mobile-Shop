import { useEffect, useState } from 'react';
import { api } from '../api';
import { inr, when } from '../format';
import { Alert, Empty, PageHead } from '../ui';
import InvoiceModal from '../InvoiceModal';

export default function Bills() {
  const [bills, setBills] = useState([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const handle = setTimeout(() => {
      const path = query.trim() ? `/api/bills?q=${encodeURIComponent(query.trim())}` : '/api/bills';
      api(path)
        .then(setBills)
        .catch((err) => setError(err.message));
    }, 200);
    return () => clearTimeout(handle);
  }, [query]);

  return (
    <section>
      <PageHead title="Bills" text="Open any bill to check it or print it again." />
      <Alert message={error} />
      <div className="toolbar">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search bill no, name, or phone" />
      </div>
      <div className="panel">
        {bills.length === 0 ? <Empty title="No bills found" text="Generated bills are listed here." /> : null}
        {bills.map((bill) => (
          <button className="list-row" type="button" key={bill._id} onClick={() => setSelected(bill)}>
            <span>
              <strong>{bill.billNo}</strong>
              <small>
                {bill.customer.name} · {bill.customer.phone} · {when(bill.createdAt)} · {bill.paymentMode}
              </small>
            </span>
            <b>{inr(bill.total)}</b>
          </button>
        ))}
      </div>
      {selected ? <InvoiceModal bill={selected} onClose={() => setSelected(null)} /> : null}
    </section>
  );
}
