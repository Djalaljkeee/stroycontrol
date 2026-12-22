// Правила дерева узлов. Без обращений к БД — общие для сервера и форм.

export const NODE_TYPES = ['building', 'section', 'floor', 'zone', 'element'] as const;
export type NodeType = (typeof NODE_TYPES)[number];

export const TYPE_LABEL: Record<NodeType, string> = {
  building: 'Корпус',
  section: 'Секция',
  floor: 'Этаж',
  zone: 'Захватка',
  element: 'Конструктив',
};

/**
 * Во что вкладывается узел; null — верхний уровень. Конструктив всегда стоит на
 * этаже: приход, перерасход и остаток считаются по этажам. У одноэтажного здания
 * заводится один этаж.
 */
const PARENTS: Record<NodeType, (NodeType | null)[]> = {
  building: [null],
  section: ['building'],
  floor: ['building', 'section'],
  zone: ['floor'],
  element: ['floor', 'zone'],
};

export const canContain = (parent: NodeType | null, child: NodeType) => PARENTS[child].includes(parent);
export const childTypes = (parent: NodeType | null) => NODE_TYPES.filter((t) => canContain(parent, t));

export const ELEMENT_KINDS = [
  { key: 'columns', label: 'Колонны' },
  { key: 'wall', label: 'Стены' },
  { key: 'floor', label: 'Перекрытие' },
  { key: 'slab', label: 'Фундаментная плита' },
  { key: 'stairs', label: 'Лестницы' },
  { key: 'prep', label: 'Бетонная подготовка' },
  { key: 'pit', label: 'Приямок, колодец' },
  { key: 'other', label: 'Другое' },
] as const;
