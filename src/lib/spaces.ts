/**
 * Liens personnels. Le lien du groupe (`?s=CODE`) est le même pour tous ; en commençant sa
 * commande, chacun obtient le sien (`?s=CODE#jeton`). Le jeton est la seule clé de la commande.
 * Placé après le `#`, il n'est jamais transmis au serveur qui héberge le site.
 */

export interface Person {
  token: string;
  /** Vide tant que la personne ne s'est pas présentée. */
  name: string;
  phone: string;
}

export type Identity = Pick<Person, 'name' | 'phone'>;

const KEY_ME = 'ana.moi';
const spacesKey = (code: string) => `ana.espaces.${code}`;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage refusé : le lien personnel suffit à retrouver la commande.
  }
}

/** Lit le jeton dans `#jeton` ; null si absent ou abîmé. */
export function parseToken(hash: string): string | null {
  const token = hash.replace(/^#/, '').toLowerCase();
  return UUID.test(token) ? token : null;
}

export function groupUrl(code: string): string {
  return `${window.location.origin}${window.location.pathname}?s=${encodeURIComponent(code)}`;
}

export function personalUrl(code: string, token: string): string {
  return `${groupUrl(code)}#${token}`;
}

/** Personnes ayant commencé une commande sur cet appareil. */
export function getPeople(code: string): Person[] {
  return read<{ people: Person[] }>(spacesKey(code), { people: [] }).people;
}

/**
 * Ajoute ou met à jour une personne. Relit toujours le stockage : deux onglets ouverts en
 * même temps ne doivent pas effacer la personne de l'autre.
 */
export function rememberPerson(code: string, person: Person): Person[] {
  const clean = { ...person, name: person.name.trim(), phone: person.phone.trim() };
  const saved = getPeople(code);
  const people = saved.some((p) => p.token === clean.token)
    ? saved.map((p) => (p.token === clean.token ? clean : p))
    : [...saved, clean];
  write(spacesKey(code), { people });

  // La première personne de la session est considérée comme propriétaire de l'appareil.
  if (clean.name && people.find((p) => p.name)?.token === clean.token) {
    write(KEY_ME, { name: clean.name, phone: clean.phone });
  }
  return people;
}

/** Identité du propriétaire de l'appareil, pour préremplir les prochaines sessions. */
export function getMe(): Identity {
  return read(KEY_ME, { name: '', phone: '' });
}
