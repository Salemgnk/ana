import { useCallback, useEffect, useRef, useState } from 'react';
import { api, subscribeToSession } from '../lib/api';
import type { PersonOrder, Session } from '../types';

const POLL_MS = 20000;

/** Recharge `load` au montage, sur ping temps réel, toutes les 20 s et au retour sur l'onglet. */
function useLiveLoader(code: string, load: () => Promise<void>) {
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    const run = () => {
      void loadRef.current();
    };
    run();
    const unsubscribe = subscribeToSession(code, run);
    const timer = setInterval(run, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') run();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      unsubscribe();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [code]);
}

export function useParticipant(code: string, clientToken: string) {
  const [session, setSession] = useState<Session | null>(null);
  const [myOrders, setMyOrders] = useState<PersonOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [s, orders] = await Promise.all([
        api.getSession(code),
        api.getMyOrders(code, clientToken),
      ]);
      setSession(s);
      setMyOrders(orders);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion impossible.');
    } finally {
      setLoading(false);
    }
  }, [code, clientToken]);

  useLiveLoader(code, load);

  return { session, myOrders, loading, error, reload: load };
}

export function useOrganizer(code: string, pin: string) {
  const [session, setSession] = useState<Session | null>(null);
  const [orders, setOrders] = useState<PersonOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api.adminGet(code, pin);
      setSession(data.session);
      setOrders(data.orders);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion impossible.');
    } finally {
      setLoading(false);
    }
  }, [code, pin]);

  useLiveLoader(code, load);

  return { session, orders, setOrders, setSession, loading, error, reload: load };
}
