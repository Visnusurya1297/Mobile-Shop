import { useEffect, useState } from 'react';
import { api } from '../api';
import { inr, when } from '../format';
import { Alert, Empty, PageHead, PageLoader } from '../ui';
import InvoiceModal from '../InvoiceModal';

const periods = [
  ['daily', 'Daily'],
  ['weekly', 'Weekly'],
  ['monthly', 'Monthly'],
  ['yearly', 'Yearly'],
];

export default function Reports() {
  const [period, setPeriod] = useState('daily');
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [bill, setBill] = useState(null);

  useEffect(() => {
    setReport(null);
    api(`/api/reports?period=${period}`)
      .then(setReport)
      .catch((err) => setError(err.message));
  }, [period]);

  const max = Math.max(1, ...(report?.buckets || []).map((bucket) => bucket.total));

  return (
    <section>
      <PageHead title="Sales" text="Daily, weekly, monthly, and yearly sales with tax." />
      <Alert message={error} />
      <div className="chips">
        {periods.map(([value, label]) => (
          <button key={value} className={period === value ? 'chip active' : 'chip'} type="button" onClick={() => setPeriod(value)}>
            {label}
          </button>
        ))}
      </div>
      {!report && !error ? <PageLoader label="Loading sales report…" /> : null}
      {report ? (
        <>
          <div className="stats">
            <article className="stat">
              <span>{report.label} sales</span>
              <strong>{inr(report.summary.total)}</strong>
              <p>{report.summary.count} bills</p>
            </article>
            <article className="stat">
              <span>Tax collected</span>
              <strong>{inr(report.summary.tax)}</strong>
            </article>
            <article className="stat">
              <span>Taxable value</span>
              <strong>{inr(report.summary.subtotal)}</strong>
            </article>
            <article className="stat">
              <span>Items sold</span>
              <strong>{report.summary.itemsSold}</strong>
            </article>
          </div>
          {report.payments.length > 0 ? (
            <div className="chips">
              {report.payments.map((payment) => (
                <span className="chip static" key={payment.mode}>
                  {payment.mode}: {inr(payment.total)} · {payment.count}
                </span>
              ))}
            </div>
          ) : null}
          {report.buckets.length > 0 ? (
            <div className="panel bars">
              {report.buckets.map((bucket) => (
                <div className="bar-row" key={bucket.key}>
                  <div className="bar-top">
                    <span>{bucket.label}</span>
                    <strong>
                      {inr(bucket.total)} · {bucket.count}
                    </strong>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${(bucket.total / max) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          <div className="panel">
            {report.bills.length === 0 ? <Empty title="No sales in this period" text="Bills you generate will appear in the matching period." /> : null}
            {report.bills.map((item) => (
              <button className="list-row" type="button" key={item._id} onClick={() => setBill(item)}>
                <span>
                  <strong>{item.billNo}</strong>
                  <small>
                    {item.customer.name} · {when(item.createdAt)} · {item.paymentMode}
                  </small>
                </span>
                <b>{inr(item.total)}</b>
              </button>
            ))}
          </div>
        </>
      ) : null}
      {bill ? <InvoiceModal bill={bill} onClose={() => setBill(null)} /> : null}
    </section>
  );
}
