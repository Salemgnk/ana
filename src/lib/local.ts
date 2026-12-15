/** Données d'organisateur gardées uniquement sur ce téléphone. */

const KEY_ORGANIZER = 'ana.organizerSessions';
const KEY_MOMO = 'ana.momoDefaults';

export const MIN_PIN_LENGTH = 6;

/** PIN à 6 chiffres tiré au hasard : un PIN par défaut commun serait deviné par le groupe. */
export function randomPin(): string {
  const [n] = crypto.getRandomValues(new Uint32Array(1));
  return String(n % 1_000_000).padStart(6, '0');
}

export interface OrganizerSessionRef {
  code: string;
  pin: string;
  title: string;
  createdAt: number;
}

export function getOrganizerSessions(): OrganizerSessionRef[] {
  try {
    const raw = localStorage.getItem(KEY_ORGANIZER);
    return raw ? (JSON.parse(raw) as OrganizerSessionRef[]) : [];
  } catch {
    return [];
  }
}

export function getOrganizerPin(code: string): string | undefined {
  return getOrganizerSessions().find((s) => s.code === code)?.pin;
}

export function rememberOrganizerSession(ref: OrganizerSessionRef) {
  const others = getOrganizerSessions().filter((s) => s.code !== ref.code);
  localStorage.setItem(KEY_ORGANIZER, JSON.stringify([ref, ...others].slice(0, 30)));
}

export function forgetOrganizerSession(code: string) {
  const rest = getOrganizerSessions().filter((s) => s.code !== code);
  localStorage.setItem(KEY_ORGANIZER, JSON.stringify(rest));
}

export function getMomoDefaults(): { info: string; link: string } {
  try {
    const raw = localStorage.getItem(KEY_MOMO);
    const parsed = raw ? (JSON.parse(raw) as { info?: string; link?: string }) : {};
    return { info: parsed.info ?? '', link: parsed.link ?? '' };
  } catch {
    return { info: '', link: '' };
  }
}

export function saveMomoDefaults(info: string, link: string) {
  localStorage.setItem(KEY_MOMO, JSON.stringify({ info: info.trim(), link: link.trim() }));
}
