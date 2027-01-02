import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from 'react-redux';
import toast from 'react-hot-toast';
import { useAppDispatch } from '@/app/hooks';
import type { RootState } from '@/app/store';
import { axiosClient, type ApiError } from '@/lib/http/axiosClient';
import { storeHeaders, type StoreScope } from '@/modules/session/tenantApi';
import type { TaxTotals } from '@/modules/taxes/taxesApi';
import { bookingsApi, type Wind } from '../api/bookingsApi';

export interface BookingFormHold extends TaxTotals {
  id: string;
  token: string;
  expiresAt: string;
  tableName: string;
  playerName: string;
  positions: Wind[];
  amountMinorUnits: number | null;
  baseAmountMinorUnits?: number;
  discountAmountMinorUnits?: number;
  membershipBenefitMinorUnits?: number;
  scope: StoreScope;
}

export function useBookingFormHold(confirming: boolean) {
  const store = useStore<RootState>();
  const dispatch = useAppDispatch();
  const current = useRef<BookingFormHold[]>([]);
  const leaving = useRef(false);
  const expirations = useRef(new Map<string, number>());
  const [holds, setHolds] = useState<BookingFormHold[]>([]);
  const [isReleasing, setIsReleasing] = useState(false);

  const releaseOnLeave = useCallback(
    (hold: BookingFormHold) => {
      const session = store.getState().session;
      if (!session.tokens || session.sessionId !== hold.scope.sessionId) return;
      void fetch(
        axiosClient.getUri({ url: `/v1/store/bookings/${hold.id}/release-hold` }),
        {
          method: 'POST',
          keepalive: true,
          headers: {
            ...storeHeaders(hold.scope),
            Authorization: `Bearer ${session.tokens.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ token: hold.token }),
        },
      ).catch(() => undefined);
    },
    [store],
  );

  function start(next: BookingFormHold) {
    if (leaving.current) {
      releaseOnLeave(next);
      return;
    }
    expirations.current.set(next.id, Date.parse(next.expiresAt));
    current.current = [...current.current, next];
    setHolds(current.current);
  }

  function clear(id?: string) {
    if (id) expirations.current.delete(id);
    else expirations.current.clear();
    current.current = id
      ? current.current.filter((entry) => entry.id !== id)
      : [];
    setHolds(current.current);
  }

  useEffect(() => {
    leaving.current = false;
    const handlePageHide = () => {
      current.current.forEach(releaseOnLeave);
      clear();
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      leaving.current = true;
      window.removeEventListener('pagehide', handlePageHide);
      current.current.forEach(releaseOnLeave);
    };
  }, [releaseOnLeave]);

  useEffect(() => {
    if (!holds.length || confirming || isReleasing) return;
    let stopped = false;
    const timers = holds.map((hold) => {
      let pending = false;
      const renew = () => {
        if (pending || !current.current.includes(hold)) return;
        pending = true;
        void dispatch(
          bookingsApi.endpoints.manageFormHold.initiate(
            {
              id: hold.id,
              scope: hold.scope,
              token: hold.token,
              operation: 'renew',
            },
            { track: false },
          ),
        )
          .unwrap()
          .then((result) => {
            if (result && current.current.includes(hold))
              expirations.current.set(
                hold.id,
                Date.parse(result.holdExpiresAt),
              );
          })
          .catch((error: ApiError) => {
            if (stopped || !current.current.includes(hold)) return;
            if (
              [403, 404, 409].includes(error.statusCode) ||
              Date.now() >=
                (expirations.current.get(hold.id) ?? Date.parse(hold.expiresAt))
            ) {
              clear(hold.id);
              toast.error(`The seat lock for ${hold.tableName} ended.`);
            }
          })
          .finally(() => {
            pending = false;
          });
      };
      const onVisibilityChange = () => {
        if (document.visibilityState === 'visible') renew();
      };
      document.addEventListener('visibilitychange', onVisibilityChange);
      const interval = window.setInterval(renew, 8_000);
      return () => {
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.clearInterval(interval);
      };
    });
    return () => {
      stopped = true;
      timers.forEach((cleanup) => cleanup());
    };
  }, [holds, confirming, isReleasing, dispatch]);

  async function releaseSeats() {
    if (!current.current.length) return true;
    setIsReleasing(true);
    try {
      const settled = await Promise.allSettled(
        current.current.map(async (hold) => {
          await dispatch(
            bookingsApi.endpoints.manageFormHold.initiate(
              {
                id: hold.id,
                scope: hold.scope,
                token: hold.token,
                operation: 'release',
              },
              { track: false },
            ),
          ).unwrap();
          clear(hold.id);
        }),
      );
      const failure = settled.find(({ status }) => status === 'rejected');
      if (failure?.status === 'rejected') {
        toast.error(
          (failure.reason as ApiError).message ||
            'Could not release the seats. The locks expire automatically.',
        );
        return false;
      }
      return true;
    } finally {
      setIsReleasing(false);
    }
  }

  return {
    hold: holds[0] ?? null,
    holds,
    start,
    clear,
    releaseSeats,
    isReleasing,
  };
}
