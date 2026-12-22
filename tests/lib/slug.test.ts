import { expect, it } from 'vitest';
import { slugOf } from '@/lib/slug';

it('код объекта: латиница, цифры, дефис; занятые получают номер', () => {
  expect(slugOf('Плазма 2')).toBe('plazma-2');
  expect(slugOf('Склад', ['sklad', 'sklad-2'])).toBe('sklad-3');
  expect(slugOf('«Щёлково» — корп. №1/')).toBe('schelkovo-korp-1');
  expect(slugOf('—')).toBe('object');
});
