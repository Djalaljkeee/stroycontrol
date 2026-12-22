// Текущий объект. Все чтения и записи учёта идут с его id: buildReport(objectId),
// buildProtection(objectId), .where(eq(таблица.objectId, objectId)).
import { asc, sql } from 'drizzle-orm';
import { db } from '@/db';
import { objects } from '@/db/schema';

export type ObjectInfo = typeof objects.$inferSelect;

/**
 * Пока в шапке нет переключателя объектов и прав по объектам, интерфейс работает
 * с одним — первым действующим по порядку. Адреса вида /o/[объект]/… заменят
 * тело этой функции, а не вызывающий код.
 */
export async function findCurrentObject(): Promise<ObjectInfo | null> {
  const [row] = await db
    .select()
    .from(objects)
    .orderBy(asc(sql`${objects.status} <> 'active'`), asc(objects.sortOrder), asc(objects.id))
    .limit(1);
  return row ?? null;
}

export async function currentObject(): Promise<ObjectInfo> {
  const object = await findCurrentObject();
  if (!object) throw new Error('В базе нет ни одного объекта строительства');
  return object;
}
