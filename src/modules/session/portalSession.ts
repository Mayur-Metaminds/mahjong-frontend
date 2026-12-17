import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { signOut } from './sessionApi';
import { signedOut } from './sessionSlice';
import { storePath } from './storePath';

export function useSignOut() {
  const tokens = useAppSelector((state) => state.session.tokens);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  return () => {
    if (tokens) void signOut(tokens.refreshToken).catch(() => undefined);
    dispatch(signedOut());
    navigate('/login', { replace: true });
  };
}

export function usePortalHome() {
  const { tokens, portalRole, authorizedStores, storeId } = useAppSelector(
    (state) => state.session,
  );
  const selected =
    authorizedStores.find((store) => store.id === storeId) ??
    authorizedStores[0];
  if (!tokens) return '/login';
  if (portalRole === 'super_admin') return '/platform-portal';
  return selected ? storePath(selected.slug, 'bookings') : '/select-store';
}
