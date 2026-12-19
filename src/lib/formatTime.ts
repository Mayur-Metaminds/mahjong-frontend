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
