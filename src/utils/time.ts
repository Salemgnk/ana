export function toTimeInput(ts?: number): string {
  if (!ts) return '';
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Heure limite du jour. Refuse une heure passée, qui clôturerait la session aussitôt. */
export function parseDeadline(time: string, now = Date.now()): number | null {
  if (!time) return null;
  const [hh, mm] = time.split(':').map(Number);
  const d = new Date(now);
  d.setHours(hh, mm, 0, 0);
  if (d.getTime() <= now) {
    throw new Error(`Il est déjà plus de ${time} : choisis une heure limite plus tard aujourd’hui.`);
  }
  return d.getTime();
}
