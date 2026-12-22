import { expect, it } from 'vitest';
import { isInn } from '@/lib/inn';
import { compareMaterials, concreteOf, rebarOf } from '@/lib/materials';

it('ИНН проверяется по контрольным цифрам', () => {
  expect(['7707083893', '500100732259'].map(isInn)).toEqual([true, true]);
  expect(['7707083894', '500100732258', '770708389', ''].map(isInn)).toEqual([false, false, false, false]);
});

it('коды новых марок — в том же виде, что у прежних', () => {
  expect(concreteOf('В7,5')).toEqual({ code: 'CONCRETE_B7_5', name: 'Бетон В7,5' });
  expect(rebarOf(12, 'А500')).toEqual({ code: 'REBAR_12_A500', name: 'Арматура ⌀12 А500' });
  expect(rebarOf(5, 'Вр-1').code).toBe('REBAR_5_BP_1');
});

it('новый класс бетона встаёт среди бетонов, а не в конец', () => {
  const m = (id: number, kind: string, concreteClass: string | null, rebarDiameter: number | null = null, isAggregate = false) =>
    ({ id, kind, concreteClass, rebarDiameter, rebarClass: null, isAggregate });
  const list = [m(1, 'concrete', 'В7,5'), m(2, 'concrete', 'В30'), m(3, 'rebar', null, null, true), m(4, 'rebar', null, 8),
    m(5, 'other', null), m(6, 'concrete', 'В12,5'), m(7, 'rebar', null, 6)];
  expect(list.sort(compareMaterials).map((x) => x.id)).toEqual([1, 6, 2, 3, 7, 4, 5]);
});
