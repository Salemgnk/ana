/**
 * Espaces personnels : tout le groupe ouvre le même lien, mais chaque personne possède
 * un jeton secret gardé sur son téléphone. Ce jeton est la seule clé de ses commandes.
 */

export interface Person {
  token: string;
  name: string;
  phone: string;
}

export interface SessionSpaces {
  people: Person[];
  /** null = espace vierge, la personne doit d'abord se présenter. */
  activeToken: string | null;
}

export type Identity = Pick<Person, 'name' | 'phone'>;

const KEY_ME = 'ana.moi';
const spacesKey = (code: string) => `ana.espaces.${code}`;
const EMPTY: SessionSpaces = { people: [], activeToken: null };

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
    // Stockage refusé (navigation privée) : l'espace ne survivra pas au rechargement.
  }
}

export function getSpaces(code: string): SessionSpaces {
  return read(spacesKey(code), EMPTY);
}

export function saveSpaces(code: string, spaces: SessionSpaces) {
  write(spacesKey(code), spaces);
}

/** Identité du propriétaire du téléphone, pour préremplir les prochaines sessions. */
export function getMe(): Identity {
  return read(KEY_ME, { name: '', phone: '' });
}

export function activePerson(spaces: SessionSpaces): Person | null {
  return spaces.people.find((p) => p.token === spaces.activeToken) ?? null;
}

/** Corrige la personne active, ou crée un nouvel espace si l'on part d'un espace vierge. */
export function identify(spaces: SessionSpaces, identity: Identity): SessionSpaces {
  const clean = { name: identity.name.trim(), phone: identity.phone.trim() };
  const current = activePerson(spaces);
  // La première personne de la session est considérée comme propriétaire du téléphone.
  if (spaces.people.length === 0 || current === spaces.people[0]) write(KEY_ME, clean);

  if (current) {
    return {
      ...spaces,
      people: spaces.people.map((p) => (p === current ? { ...p, ...clean } : p)),
    };
  }
  const person: Person = { token: crypto.randomUUID(), ...clean };
  return { people: [...spaces.people, person], activeToken: person.token };
}
