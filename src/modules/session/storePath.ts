import { useParams } from 'react-router-dom';

export function storePath(slug: string, path = '') {
  const suffix = path.replace(/^\/+/, '');
  return `/${encodeURIComponent(slug)}${suffix ? `/${suffix}` : ''}`;
}

export function useStorePath() {
  const { storeSlug = '' } = useParams<'storeSlug'>();
  return (path?: string) => storePath(storeSlug, path);
}
