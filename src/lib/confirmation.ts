import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from 'react';

export interface ConfirmationOptions {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
}
type RequestConfirmation = (
  options: ConfirmationOptions,
  signal: AbortSignal,
) => Promise<boolean>;
export const ConfirmationContext = createContext<RequestConfirmation | null>(
  null,
);

export function useConfirmation() {
  const request = useContext(ConfirmationContext);
  const pending = useRef(new Set<AbortController>());
  useEffect(
    () => () => {
      for (const controller of pending.current) controller.abort();
      pending.current.clear();
    },
    [],
  );
  if (!request)
    throw new Error('useConfirmation requires ConfirmationProvider');
  return useCallback(
    (options: ConfirmationOptions) => {
      const controller = new AbortController();
      pending.current.add(controller);
      return request(options, controller.signal).finally(() =>
        pending.current.delete(controller),
      );
    },
    [request],
  );
}
