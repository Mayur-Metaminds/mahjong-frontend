const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
});

export function formatPrice(amount: number | bigint) {
  if (typeof amount === 'number') return currency.format(amount / 100);
  const whole = amount < 0n && amount > -100n ? -0 : amount / 100n;
  const absolute = amount < 0n ? -amount : amount;
  const fraction = (absolute % 100n).toString().padStart(2, '0');
  return currency.formatToParts(whole).map((part) => part.type === 'fraction' ? fraction : part.value).join('');
}
