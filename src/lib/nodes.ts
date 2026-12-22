// Дерево узлов из прежних справочников: корпус → этажи (tiers) → конструктивы
// этажей (structures с этажом). Нужен импорту исходных данных; на рабочей базе
// то же сделала миграция 0005.
import { and, eq, isNotNull } from 'drizzle-orm';
import { db } from '@/db';
import { objects, structureNodes, structures, tiers } from '@/db/schema';

/** Повторный запуск обновляет узлы по коду и не создаёт дублей. */
export async function syncNodes(objectId: number): Promise<number> {
  return db.transaction(async (tx) => {
    const upsert = async (v: Omit<typeof structureNodes.$inferInsert, 'objectId' | 'path'>) => {
      const [row] = await tx
        .insert(structureNodes)
        .values({ ...v, objectId })
        .onConflictDoUpdate({ target: [structureNodes.objectId, structureNodes.code], set: v })
        .returning({ id: structureNodes.id });
      return row.id;
    };

    const [object] = await tx.select().from(objects).where(eq(objects.id, objectId));
    if (!object) throw new Error(`Объект ${objectId} не найден`);
    let count = 1;
    const buildingId = await upsert({ parentId: null, type: 'building', code: object.shortName, name: object.name });

    const floorId = new Map<number, number>();
    for (const t of await tx.select().from(tiers).where(eq(tiers.objectId, objectId)).orderBy(tiers.sortOrder)) {
      const id = await upsert({
        parentId: buildingId,
        type: 'floor',
        code: t.code,
        name: t.name,
        levelFrom: t.levelFrom,
        levelTo: t.levelTo,
        sortOrder: t.sortOrder,
      });
      await tx.update(tiers).set({ nodeId: id }).where(eq(tiers.id, t.id));
      floorId.set(t.id, id);
      count++;
    }

    const elements = await tx
      .select()
      .from(structures)
      .where(and(eq(structures.objectId, objectId), isNotNull(structures.tierId)))
      .orderBy(structures.sortOrder);
    for (const s of elements) {
      const id = await upsert({
        parentId: floorId.get(s.tierId!)!,
        type: 'element',
        code: s.code,
        name: s.name,
        kind: s.kind,
        levelFrom: s.level,
        sortOrder: s.sortOrder,
      });
      await tx.update(structures).set({ nodeId: id }).where(eq(structures.id, s.id));
      count++;
    }
    return count;
  });
}
