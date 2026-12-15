import { expect, test } from 'vitest';
import type { MenuItem, OrderItem } from '../types';
import { cartFromOrder, changeQty } from './cart';
import { parseDeadline, toTimeInput } from './time';

test('changeQty retire une ligne à zéro et plafonne à 50', () => {
  expect(changeQty({ a: 1 }, 'a', -1)).toEqual({});
  expect(changeQty({ a: 50 }, 'a', 1)).toEqual({ a: 50 });
  expect(changeQty({}, 'a', -1)).toEqual({});
});

test('cartFromOrder écarte les articles épuisés ou supprimés et les signale', () => {
  const menu = [
    { id: 'a', available: true },
    { id: 'b', available: false },
  ] as MenuItem[];
  const items = [
    { menuItemId: 'a', label: 'A', quantity: 2 },
    { menuItemId: 'b', label: 'B', quantity: 1 },
    { menuItemId: 'c', label: 'C', quantity: 1 },
  ] as OrderItem[];
  expect(cartFromOrder(menu, items)).toEqual({ cart: { a: 2 }, missing: ['B', 'C'] });
});

test('parseDeadline refuse une heure déjà passée', () => {
  const noon = new Date(2026, 11, 15, 12, 0).getTime();
  expect(toTimeInput(parseDeadline('12:30', noon)!)).toBe('12:30');
  expect(parseDeadline('', noon)).toBeNull();
  expect(() => parseDeadline('11:59', noon)).toThrow(/déjà plus de/);
});
