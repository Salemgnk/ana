import { beforeEach, expect, test, vi } from 'vitest';
import { activePerson, getMe, getSpaces, identify, saveSpaces } from './spaces';

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  });
});

test('chaque personne a son propre jeton, retrouvé après rechargement', () => {
  const kofi = identify(getSpaces('ABC'), { name: ' Kofi ', phone: '07000000' });
  const both = identify({ ...kofi, activeToken: null }, { name: 'Amina', phone: '07000001' });
  saveSpaces('ABC', both);

  const reloaded = getSpaces('ABC');
  expect(reloaded.people.map((p) => p.name)).toEqual(['Kofi', 'Amina']);
  expect(new Set(reloaded.people.map((p) => p.token)).size).toBe(2);
  expect(activePerson(reloaded)?.name).toBe('Amina');
  expect(getSpaces('XYZ').people).toEqual([]);
});

test('corriger son nom garde le même jeton', () => {
  const before = identify(getSpaces('ABC'), { name: 'Kofy', phone: '07000000' });
  const after = identify(before, { name: 'Kofi', phone: '07000000' });
  expect(after.people).toEqual([{ ...before.people[0], name: 'Kofi' }]);
});

test("une personne invitée ne remplace pas l'identité du propriétaire du téléphone", () => {
  const kofi = identify(getSpaces('ABC'), { name: 'Kofi', phone: '07000000' });
  identify({ ...kofi, activeToken: null }, { name: 'Amina', phone: '07000001' });
  expect(getMe().name).toBe('Kofi');
});
