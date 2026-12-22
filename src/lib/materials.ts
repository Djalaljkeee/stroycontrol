// Материалы: порядок в списках и то, что собирается из марки. Без обращений к БД.

export interface MaterialOrder {
  id: number;
  kind: string;
  concreteClass: string | null;
  rebarDiameter: number | null;
  rebarClass: string | null;
  isAggregate: boolean;
}

const KINDS = ['concrete', 'rebar', 'other'];
const classValue = (c: string | null) => Number((c ?? '').replace(/[^\d,]/g, '').replace(',', '.')) || 0;

/** Бетон по классу, арматура общей позицией и по диаметрам, затем прочее в порядке заведения. */
export function compareMaterials(a: MaterialOrder, b: MaterialOrder): number {
  return (
    KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) ||
    classValue(a.concreteClass) - classValue(b.concreteClass) ||
    Number(b.isAggregate) - Number(a.isAggregate) ||
    (a.rebarDiameter ?? 0) - (b.rebarDiameter ?? 0) ||
    (a.rebarClass ?? '').localeCompare(b.rebarClass ?? '') ||
    a.id - b.id
  );
}

/** ГОСТ 26633. */
export const CONCRETE_CLASSES = [
  'В3,5', 'В5', 'В7,5', 'В10', 'В12,5', 'В15', 'В20', 'В22,5', 'В25', 'В27,5', 'В30', 'В35', 'В40', 'В45', 'В50', 'В55', 'В60',
] as const;
export const REBAR_CLASSES = ['А240', 'А400', 'А500', 'А500С', 'А600', 'В500', 'Вр-1'] as const;
export const REBAR_DIAMETERS = [3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 32, 36, 40] as const;

const latin = (s: string) =>
  s.replace(/[АВСр]/g, (c) => ({ А: 'A', В: 'B', С: 'C', р: 'p' })[c]!).replace(/[,-]/g, '_').toUpperCase();

export const concreteOf = (concreteClass: string) => ({
  code: `CONCRETE_${latin(concreteClass)}`,
  name: `Бетон ${concreteClass}`,
});

export const rebarOf = (diameter: number, rebarClass: string) => ({
  code: `REBAR_${diameter}_${latin(rebarClass)}`,
  name: `Арматура ⌀${diameter} ${rebarClass}`,
});
