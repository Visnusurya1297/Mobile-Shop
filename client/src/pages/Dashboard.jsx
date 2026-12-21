import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context';
import { inr, when } from '../format';
import { Alert, Empty, PageHead, PageLoader, StockBadge } from '../ui';
import InvoiceModal from '../InvoiceModal';

const cards = [
  ['daily', 'Today'],
  ['weekly', 'This week'],
  ['monthly', 'This month'],
  ['yearly', 'This year'],
];

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [bill, setBill] = useState(null);

  useEffect(() => {
    api('/api/reports/overview')
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  return (
    <section>
      <PageHead title="Dashboard" text="Sales, stock, and the latest bills at a glance.">
        <Link className="btn primary" to="/billing">
          New bill
        </Link>
      </PageHead>
      <Alert message={error} />
      {!data && !error ? <PageLoader label="Loading dashboard…" /> : null}
      {data ? (
        <>
          <div className="stats">
            {cards.map(([key, label]) => (
              <article className="stat" key={key}>
                <span>{label}</span>
                <strong>{inr(data.ranges[key].total)}</strong>
                <p>
                  {data.ranges[key].count} bills · tax {inr(data.ranges[key].tax)}
                </p>
              </article>
            ))}
          </div>
          <div className="stats slim">
            <article className="stat">
              <span>Units in stock</span>
              <strong>{data.stock.units}</strong>
            </article>
            <article className="stat">
              <span>Stock value</span>
              <strong>{inr(data.stock.value)}</strong>
            </article>
            <article className="stat">
              <span>Low stock items</span>
              <strong>{data.stock.lowCount}</strong>
            </article>
          </div>
          <div className="split">
            <section className="panel">
              <div className="panel-head">
                <h2>Recent bills</h2>
                <Link to="/bills">View all</Link>
              </div>
              {data.recent.length === 0 ? (
                <Empty title="No bills yet" text="Create a bill and it will show up here." />
              ) : (
                data.recent.map((item) => (
                  <button className="list-row" type="button" key={item._id} onClick={() => setBill(item)}>
                    <span>
                      <strong>{item.billNo}</strong>
                      <small>
                        {item.customer.name} · {when(item.createdAt)}
                      </small>
                    </span>
                    <b>{inr(item.total)}</b>
                  </button>
                ))
              )}
            </section>
            <section className="panel">
              <div className="panel-head">
                <h2>Low stock</h2>
                {user?.role === 'superadmin' ? <Link to="/stock">Update stock</Link> : null}
              </div>
              {data.stock.lowItems.length === 0 ? (
                <Empty title="Stock looks good" text="Nothing is at 3 or below." />
              ) : (
                data.stock.lowItems.map((item) => (
                  <div className="list-row static" key={item.variantId}>
                    <span>
                      <strong>{item.productName}</strong>
                      <small>{item.variantName}</small>
                    </span>
                    <StockBadge stock={item.stock} />
                  </div>
                ))
              )}
            </section>
          </div>
        </>
      ) : null}
      {bill ? <InvoiceModal bill={bill} onClose={() => setBill(null)} /> : null}
    </section>
  );
}
