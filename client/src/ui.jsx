import { useEffect } from 'react';

export function PageHead({ title, text, children }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {text ? <p>{text}</p> : null}
      </div>
      {children ? <div className="page-actions">{children}</div> : null}
    </div>
  );
}

export function Alert({ message }) {
  if (!message) return null;
  return <div className="alert">{message}</div>;
}

export function StockBadge({ stock }) {
  const tone = stock <= 0 ? 'bad' : stock <= 3 ? 'low' : 'ok';
  const label = stock <= 0 ? 'Out of stock' : `${stock} in stock`;
  return <span className={`badge ${tone}`}>{label}</span>;
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Empty({ title, text }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}

export function PageLoader({ label = 'Loading data…' }) {
  return <div className="page-loader" role="status"><span className="loader-spinner" />{label}</div>;
}

export function ConfirmDialog({ title = 'Are you sure?', message, confirmLabel = 'Confirm', onConfirm, onCancel, danger = false }) {
  return (
    <div className="modal-backdrop confirm-backdrop" onMouseDown={onCancel}>
      <div className="modal confirm-modal" role="alertdialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-head"><h2>{title}</h2><button className="icon-btn" type="button" onClick={onCancel} aria-label="Close">×</button></div>
        <p>{message}</p>
        <div className="form-actions"><button className="btn ghost" type="button" onClick={onCancel}>Cancel</button><button className={`btn ${danger ? 'danger' : 'primary'}`} type="button" onClick={onConfirm}>{confirmLabel}</button></div>
      </div>
    </div>
  );
}
