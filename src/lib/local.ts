/** Données gardées uniquement sur ce téléphone. */

const KEY_CLIENT_TOKEN = 'ana.clientToken';
const KEY_NAME = 'ana.name';
const KEY_PROFILES = 'ana.profiles';
const KEY_ORGANIZER = 'ana.organizerSessions';
const KEY_MOMO = 'ana.momoDefaults';

export interface LocalProfile {
  name: string;
  token: string;
}

export function getClientToken(): string {
  let token = localStorage.getItem(KEY_CLIENT_TOKEN);
  if (!token) {
    token = crypto.randomUUID();
    localStorage.setItem(KEY_CLIENT_TOKEN, token);
  }
  return token;
}

export function getSavedName(): string {
  return localStorage.getItem(KEY_NAME) ?? '';
}

export function saveName(name: string) {
  const clean = name.trim();
  localStorage.setItem(KEY_NAME, clean);
  if (clean) {
    const token = getClientToken();
    const profiles = getLocalProfiles().filter(
      (p) => p.token !== token && p.name.toLowerCase() !== clean.toLowerCase(),
    );
    localStorage.setItem(
      KEY_PROFILES,
      JSON.stringify([{ name: clean, token }, ...profiles].slice(0, 12)),
    );
  }
}

export function getLocalProfiles(): LocalProfile[] {
  try {
    const raw = localStorage.getItem(KEY_PROFILES);
    return raw ? (JSON.parse(raw) as LocalProfile[]) : [];
  } catch {
    return [];
  }
}

export function switchToProfile(profile: LocalProfile): string {
  localStorage.setItem(KEY_CLIENT_TOKEN, profile.token);
  localStorage.setItem(KEY_NAME, profile.name);
  return profile.token;
}

/** Crée un nouveau jeton isolé pour une autre personne sur le même téléphone. */
export function rotateClientToken(): string {
  const token = crypto.randomUUID();
  localStorage.setItem(KEY_CLIENT_TOKEN, token);
  localStorage.removeItem(KEY_NAME);
  return token;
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
