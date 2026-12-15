import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage, isPinError, subscribeToSession } from '../lib/api';
import type { PersonOrder, Session } from '../types';

const POLL_MS = 20000;

/** Appelle `load` au montage et quand il change (autre personne, autre PIN), sur ping temps réel, toutes les 20 s et au retour sur l'onglet. */
function useLiveLoader(code: string, load: () => Promise<void>) {
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
    void load();
  }, [load]);

  useEffect(() => {
    const run = () => {
      void loadRef.current();
    };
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

/** Session et commandes de la personne active (`token` null = espace encore vierge). */
export function useParticipant(code: string, token: string | null) {
  const [session, setSession] = useState<Session | null>(null);
  const [mine, setMine] = useState<{ token: string; orders: PersonOrder[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const tokenRef = useRef(token);
  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const load = useCallback(async () => {
    try {
      const [s, orders] = await Promise.all([
        api.getSession(code),
        token ? api.getMyOrders(code, token) : [],
      ]);
      setSession(s);
      // Réponse arrivée après un changement de personne : elle ne doit pas s'afficher.
      if (token && tokenRef.current === token) setMine({ token, orders });
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [code, token]);

  useLiveLoader(code, load);

  /** null tant que les commandes de cette personne ne sont pas chargées. */
  const orders = mine && mine.token === token ? mine.orders : null;
  return { session, orders, error, reload: load };
}

export function useOrganizer(code: string, pin: string, onPinRejected: (pin: string) => void) {
  const [session, setSession] = useState<Session | null>(null);
  const [orders, setOrders] = useState<PersonOrder[]>([]);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef({ pin, onPinRejected });
  useEffect(() => {
    latest.current = { pin, onPinRejected };
  });

  const load = useCallback(async () => {
    try {
      const data = await api.adminGet(code, pin);
      setSession(data.session);
      setOrders(data.orders);
      setError(null);
    } catch (err) {
      if (latest.current.pin !== pin) return; // réponse liée à un ancien PIN
      // Sans cela, la relance automatique épuiserait les essais autorisés.
      if (isPinError(err)) latest.current.onPinRejected(pin);
      setError(errorMessage(err));
    }
  }, [code, pin]);

  useLiveLoader(code, load);

  return { session, orders, setOrders, setSession, error, reload: load };
}
