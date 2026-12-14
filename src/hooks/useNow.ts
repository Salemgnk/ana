import { useEffect, useState } from 'react';

export function useNow(intervalMs = 15000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export function formatRemaining(deadline: number, now: number) {
  const min = Math.ceil((deadline - now) / 60000);
  if (min <= 0) return 'fermé';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

export function isSessionOpen(
  session: { status: 'open' | 'closed'; deadline?: number },
  now: number,
) {
  return session.status === 'open' && !(session.deadline && now > session.deadline);
}
