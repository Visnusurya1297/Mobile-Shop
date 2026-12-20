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
