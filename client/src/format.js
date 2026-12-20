export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function splitTax(inclusiveUnit, qty, taxPercent) {
  const gross = roundMoney(Number(inclusiveUnit) * Number(qty));
  const rate = Number(taxPercent) || 0;
  if (rate <= 0) return { taxable: gross, tax: 0, gross };
  const taxable = roundMoney((gross * 100) / (100 + rate));
  const tax = roundMoney(gross - taxable);
  return { taxable, tax, gross };
}

export function inr(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(Number(value) || 0);
}

export function when(value) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value));
}

export function initials(name) {
  const parts = String(name || 'Shop')
    .trim()
    .split(/\s+/)
    .slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() || '').join('') || 'S';
}
