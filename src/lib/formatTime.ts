export function formatTime(time: string | undefined) {
  if (!time) return '—';
  const [hour, minute] = time.split(':');
  const value = Number(hour);
  return `${value % 12 || 12}:${minute} ${value >= 12 ? 'PM' : 'AM'}`;
}
