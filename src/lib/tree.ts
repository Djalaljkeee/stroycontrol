// Правка дерева узлов объекта. Узлы — источник: этажи (tiers) и конструктивы
// (structures), по которым идут расчёты, обновляются из них в той же транзакции.
import { and, asc, count, eq, inArray, max } from 'drizzle-orm';
import { db } from '@/db';
import {
  auditLog,
  baselines,
  closings,
  deliveries,
  issues,
  ks6aLines,
  objects,
  pours,
  structureNodes,
  structures,
  tiers,
} from '@/db/schema';
import { canContain, childTypes, TYPE_LABEL, type NodeType } from './tree-rules';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type TreeNode = typeof structureNodes.$inferSelect;

/** Отказ, который показывают пользователю; транзакция откатывается. */
export class TreeError extends Error {}

export async function loadTree(objectId: number, tx: Tx | typeof db = db): Promise<TreeNode[]> {
  const rows = await tx
    .select()
    .from(structureNodes)
    .where(eq(structureNodes.objectId, objectId))
    .orderBy(asc(structureNodes.sortOrder), asc(structureNodes.id));
  // Обход в глубину: родитель, затем его поддерево — в этом порядке и этажи, и экран.
  const byParent = new Map<number | null, TreeNode[]>();
  for (const r of rows) byParent.set(r.parentId, [...(byParent.get(r.parentId) ?? []), r]);
  const out: TreeNode[] = [];
  const visit = (parentId: number | null) => {
    for (const node of byParent.get(parentId) ?? []) {
      out.push(node);
      visit(node.id);
    }
  };
  visit(null);
  return out;
}

/** Переносит узлы в tiers и structures; лишних записей не делает. */
export async function projectNodes(tx: Tx, objectId: number): Promise<void> {
  const nodes = await loadTree(objectId, tx);
  const byId = new Map(nodes.map((x) => [x.id, x]));
  const above = (node: TreeNode): TreeNode[] => {
    const parent = node.parentId != null ? byId.get(node.parentId) : undefined;
    return parent ? [...above(parent), parent] : [];
  };
  const manyBuildings = nodes.filter((x) => x.type === 'building').length > 1;

  const tierRows = await tx.select().from(tiers).where(eq(tiers.objectId, objectId));
  const tierByNode = new Map(tierRows.map((t) => [t.nodeId, t]));
  let order = 0;
  for (const node of nodes.filter((x) => x.type === 'floor')) {
    const tier = tierByNode.get(node.id);
    if (!tier) throw new Error(`У этажа ${node.code} нет записи в tiers`);
    // «Этаж 1» есть в каждом корпусе — в списках его отличает корпус и секция.
    const prefix = above(node).filter((p) => p.type === 'section' || (p.type === 'building' && manyBuildings));
    const next = {
      name: [...prefix, node].map((p) => p.name).join(' · '),
      levelFrom: node.levelFrom,
      levelTo: node.levelTo,
      sortOrder: ++order,
    };
    if (
      tier.name !== next.name ||
      tier.levelFrom !== next.levelFrom ||
      tier.levelTo !== next.levelTo ||
      tier.sortOrder !== next.sortOrder
    ) {
      await tx.update(tiers).set(next).where(eq(tiers.id, tier.id));
    }
  }

  const structureRows = await tx.select().from(structures).where(eq(structures.objectId, objectId));
  const structureByNode = new Map(structureRows.map((s) => [s.nodeId, s]));
  for (const node of nodes.filter((x) => x.type === 'element')) {
    const structure = structureByNode.get(node.id);
    if (!structure) throw new Error(`У конструктива ${node.code} нет записи в structures`);
    const floor = above(node).find((p) => p.type === 'floor');
    const tier = floor && tierByNode.get(floor.id);
    if (!tier) throw new Error(`Конструктив ${node.code} стоит не на этаже`);
    if (structure.tierId !== tier.id && (await factsOf(tx, [structure.id])) > 0) {
      throw new TreeError(
        `По конструктиву «${node.name}» уже есть приход или выполнение — на другой этаж его не перенести`,
      );
    }
    const kind = node.kind ?? 'other';
    if (
      structure.name !== node.name ||
      structure.level !== node.levelFrom ||
      structure.kind !== kind ||
      structure.tierId !== tier.id
    ) {
      await tx
        .update(structures)
        .set({ name: node.name, level: node.levelFrom, kind, tierId: tier.id })
        .where(eq(structures.id, structure.id));
    }
  }
}

/** Сколько записей учёта ссылается на конструктивы. */
async function factsOf(tx: Tx, structureIds: number[]): Promise<number> {
  let total = 0;
  for (const table of [deliveries, pours, closings, issues]) {
    const [row] = await tx.select({ n: count() }).from(table).where(inArray(table.structureId, structureIds));
    total += row.n;
  }
  return total;
}

/** Правки дерева идут по одной на объект; каждая заканчивается переносом в справочники и записью в журнал. */
async function change<T>(
  objectId: number,
  userId: number,
  action: string,
  fn: (tx: Tx) => Promise<{ nodeId: number; payload: unknown; result: T }>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.select({ id: objects.id }).from(objects).where(eq(objects.id, objectId)).for('update');
    const { nodeId, payload, result } = await fn(tx);
    await projectNodes(tx, objectId);
    await tx
      .insert(auditLog)
      .values({ objectId, userId, action, entity: 'node', entityId: nodeId, payload: JSON.stringify(payload) });
    return result;
  });
}

async function nodeOf(tx: Tx, objectId: number, id: number): Promise<TreeNode & { type: NodeType }> {
  const [node] = await tx
    .select()
    .from(structureNodes)
    .where(and(eq(structureNodes.objectId, objectId), eq(structureNodes.id, id)));
  if (!node) throw new TreeError('Узел не найден — возможно, его уже удалили');
  return node as TreeNode & { type: NodeType };
}

export interface NodeFields {
  name: string;
  levelFrom: string | null;
  levelTo: string | null;
  /** Вид конструктива. */
  kind: string | null;
}

export interface NewNode extends NodeFields {
  parentId: number | null;
  type: NodeType;
  /** Комплект РД этажа: 'КЖ1'. */
  stage: string | null;
  /** Строка договора, в которую входит конструктив; null — без строки. */
  contractLineId: number | null;
}

const CODE_PREFIX: Record<NodeType, string> = { building: 'К', section: 'С', floor: 'Э', zone: 'З', element: 'КН' };

/** Обозначение для сводок и выгрузки: «Э3», «КН12». Занятые пропускаются. */
async function freeCode(tx: Tx, objectId: number, type: NodeType): Promise<string> {
  const rows = [
    ...(await tx.select({ code: structureNodes.code }).from(structureNodes).where(eq(structureNodes.objectId, objectId))),
    ...(await tx.select({ code: structures.code }).from(structures).where(eq(structures.objectId, objectId))),
    ...(await tx.select({ code: tiers.code }).from(tiers).where(eq(tiers.objectId, objectId))),
  ];
  const used = new Set(rows.map((r) => r.code));
  let i = 1;
  while (used.has(`${CODE_PREFIX[type]}${i}`)) i++;
  return `${CODE_PREFIX[type]}${i}`;
}

export function addNode(objectId: number, userId: number, v: NewNode): Promise<number> {
  return change(objectId, userId, 'create', async (tx) => {
    const parent = v.parentId != null ? await nodeOf(tx, objectId, v.parentId) : null;
    if (!canContain(parent?.type ?? null, v.type)) {
      const allowed = childTypes(parent?.type ?? null).map((t) => TYPE_LABEL[t].toLowerCase());
      throw new TreeError(`Сюда можно добавить только: ${allowed.join(', ') || 'ничего'}`);
    }
    const code = await freeCode(tx, objectId, v.type);
    const [last] = await tx
      .select({ value: max(structureNodes.sortOrder) })
      .from(structureNodes)
      .where(eq(structureNodes.objectId, objectId));
    const [node] = await tx
      .insert(structureNodes)
      .values({
        objectId,
        parentId: parent?.id ?? null,
        type: v.type,
        code,
        name: v.name,
        kind: v.type === 'element' ? (v.kind ?? 'other') : null,
        levelFrom: v.levelFrom,
        levelTo: v.levelTo,
        sortOrder: (last.value ?? 0) + 1,
      })
      .returning({ id: structureNodes.id });

    if (v.type === 'floor') {
      await tx.insert(tiers).values({ objectId, code, name: v.name, stage: v.stage ?? '—', nodeId: node.id });
    }
    if (v.type === 'element') {
      // Этаж нужен сразу: projectNodes отличает по нему перенос от нового узла.
      const parentStructureId = await contractParent(tx, objectId, v.contractLineId);
      const [lastStructure] = await tx
        .select({ value: max(structures.sortOrder) })
        .from(structures)
        .where(eq(structures.objectId, objectId));
      await tx.insert(structures).values({
        objectId,
        parentId: parentStructureId,
        code,
        name: v.name,
        kind: v.kind ?? 'other',
        level: v.levelFrom,
        sortOrder: (lastStructure.value ?? 0) + 1,
        nodeId: node.id,
      });
    }
    return { nodeId: node.id, payload: { ...v, code }, result: node.id };
  });
}

/** Строка договора для конструктива: указанная либо корень дерева договора. */
async function contractParent(tx: Tx, objectId: number, lineId: number | null): Promise<number> {
  const rows = await tx.select().from(structures).where(eq(structures.objectId, objectId));
  if (lineId != null) {
    const line = rows.find((s) => s.id === lineId);
    // Строка, уже стоящая на этаже, — сама конструктив, вложить в неё другой нельзя.
    if (!line || line.tierId != null) throw new TreeError('Строка договора не найдена');
    return line.id;
  }
  const root = rows.find((s) => s.parentId == null && s.kind === 'object');
  if (root) return root.id;
  const [object] = await tx.select().from(objects).where(eq(objects.id, objectId));
  const [created] = await tx
    .insert(structures)
    .values({ objectId, code: object.shortName, name: object.name, kind: 'object' })
    .returning({ id: structures.id });
  return created.id;
}

export function updateNode(objectId: number, userId: number, id: number, v: NodeFields): Promise<void> {
  return change(objectId, userId, 'update', async (tx) => {
    const node = await nodeOf(tx, objectId, id);
    await tx
      .update(structureNodes)
      .set({ ...v, kind: node.type === 'element' ? (v.kind ?? node.kind) : null })
      .where(eq(structureNodes.id, id));
    const { name, levelFrom, levelTo, kind } = node;
    return { nodeId: id, payload: { before: { name, levelFrom, levelTo, kind }, after: v }, result: undefined };
  });
}

export function moveNode(objectId: number, userId: number, id: number, parentId: number): Promise<void> {
  return change(objectId, userId, 'move', async (tx) => {
    const node = await nodeOf(tx, objectId, id);
    const parent = await nodeOf(tx, objectId, parentId);
    if (!canContain(parent.type, node.type)) {
      throw new TreeError(`${TYPE_LABEL[node.type]} нельзя вложить сюда: ${TYPE_LABEL[parent.type].toLowerCase()}`);
    }
    await tx.update(structureNodes).set({ parentId }).where(eq(structureNodes.id, id));
    return { nodeId: id, payload: { from: node.parentId, to: parentId }, result: undefined };
  });
}

/** Меняет узел местами с соседом того же родителя. */
export function shiftNode(objectId: number, userId: number, id: number, direction: 'up' | 'down'): Promise<void> {
  return change(objectId, userId, 'reorder', async (tx) => {
    const node = await nodeOf(tx, objectId, id);
    const siblings = (await loadTree(objectId, tx)).filter((x) => x.parentId === node.parentId);
    const from = siblings.findIndex((x) => x.id === id);
    const to = direction === 'up' ? from - 1 : from + 1;
    if (to >= 0 && to < siblings.length) {
      // Те же значения порядка раздаются заново; совпадающие разводятся.
      const orders = siblings.map((x) => x.sortOrder);
      for (let i = 1; i < orders.length; i++) orders[i] = Math.max(orders[i], orders[i - 1] + 1);
      [siblings[from], siblings[to]] = [siblings[to], siblings[from]];
      for (const [i, s] of siblings.entries()) {
        if (s.sortOrder !== orders[i]) {
          await tx.update(structureNodes).set({ sortOrder: orders[i] }).where(eq(structureNodes.id, s.id));
        }
      }
    }
    return { nodeId: id, payload: { direction }, result: undefined };
  });
}

/** Удаляет пустой узел: без вложенных, без учёта, без проектных объёмов и правил КС-6а. */
export function deleteNode(objectId: number, userId: number, id: number): Promise<number | null> {
  return change(objectId, userId, 'delete', async (tx) => {
    const node = await nodeOf(tx, objectId, id);
    const [children] = await tx.select({ n: count() }).from(structureNodes).where(eq(structureNodes.parentId, id));
    if (children.n > 0) throw new TreeError('Сначала удалите или перенесите вложенные узлы');

    const [tier] = await tx.select().from(tiers).where(eq(tiers.nodeId, id));
    if (tier) {
      const [d] = await tx.select({ n: count() }).from(deliveries).where(eq(deliveries.tierId, tier.id));
      const [b] = await tx.select({ n: count() }).from(baselines).where(eq(baselines.tierId, tier.id));
      const [s] = await tx.select({ n: count() }).from(structures).where(eq(structures.tierId, tier.id));
      if (d.n + b.n + s.n > 0) throw new TreeError('На этаж записаны приход или проектные объёмы — удалить нельзя');
      await tx.delete(tiers).where(eq(tiers.id, tier.id));
    }
    const [structure] = await tx.select().from(structures).where(eq(structures.nodeId, id));
    if (structure) {
      const [b] = await tx.select({ n: count() }).from(baselines).where(eq(baselines.structureId, structure.id));
      const [k] = await tx.select({ n: count() }).from(ks6aLines).where(eq(ks6aLines.structureId, structure.id));
      const [c] = await tx.select({ n: count() }).from(structures).where(eq(structures.parentId, structure.id));
      if ((await factsOf(tx, [structure.id])) + b.n + k.n + c.n > 0) {
        throw new TreeError('По конструктиву есть приход, выполнение, проектные объёмы или правила КС-6а — удалить нельзя');
      }
      await tx.delete(structures).where(eq(structures.id, structure.id));
    }
    await tx.delete(structureNodes).where(eq(structureNodes.id, id));
    return { nodeId: id, payload: node, result: node.parentId };
  });
}
