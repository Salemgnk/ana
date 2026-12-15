import { beforeEach, expect, test, vi } from 'vitest';
import { getMe, getPeople, parseToken, rememberPerson } from './spaces';

const kofi = { token: crypto.randomUUID(), name: 'Kofi', phone: '07000000' };
const amina = { token: crypto.randomUUID(), name: 'Amina', phone: '07000001' };

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  });
});

test('deux onglets commencés en même temps gardent chacun leur personne', () => {
  rememberPerson('ABC', { ...kofi, name: '', phone: '' });
  rememberPerson('ABC', { ...amina, name: '', phone: '' });
  rememberPerson('ABC', kofi);
  rememberPerson('ABC', amina);
  expect(getPeople('ABC')).toEqual([kofi, amina]);
  expect(getPeople('XYZ')).toEqual([]);
});

test("une personne invitée ne remplace pas l'identité du propriétaire de l'appareil", () => {
  rememberPerson('ABC', kofi);
  rememberPerson('ABC', amina);
  expect(getMe().name).toBe('Kofi');
});

test('parseToken ignore un lien sans jeton ou tronqué', () => {
  expect(parseToken(`#${kofi.token}`)).toBe(kofi.token);
  expect(parseToken('')).toBeNull();
  expect(parseToken(`#${kofi.token.slice(0, 20)}`)).toBeNull();
});
