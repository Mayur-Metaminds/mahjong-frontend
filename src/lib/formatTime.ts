export function formatTime(time: string | undefined) {
  if (!time) return '—';
  const [hour, minute] = time.split(':');
  const value = Number(hour);
  return `${value % 12 || 12}:${minute} ${value >= 12 ? 'PM' : 'AM'}`;
}

export function formatBookingTime(start: string, end: string, timeZone?: string) {
  const clock = new Intl.DateTimeFormat('en-IN', { timeZone, hour: 'numeric', minute: '2-digit' });
  return `${clock.format(new Date(start))} – ${clock.format(new Date(end))}`;
}

export function formatStoreDateTime(value: string, timeZone: string) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(value)).replace(' ', 'T');
}
