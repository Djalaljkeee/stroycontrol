// Текущий объект. Все чтения и записи учёта идут с его id: buildReport(objectId),
// buildProtection(objectId), .where(eq(таблица.objectId, objectId)).
import { cache } from 'react';
import { asc, sql } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { db } from '@/db';
import { objects } from '@/db/schema';
import { OBJECT_COOKIE } from './object-cookie';

export type ObjectInfo = typeof objects.$inferSelect;

/** Все объекты: сначала действующие. Прав по объектам пока нет — их видит каждый вошедший. */
export const listObjects = cache(
  (): Promise<ObjectInfo[]> =>
    db
      .select()
      .from(objects)
      .orderBy(asc(sql`${objects.status} <> 'active'`), asc(objects.sortOrder), asc(objects.id)),
);

/** Первый действующий объект — для скриптов и тестов, где нет запроса и cookie. */
export async function firstObject(): Promise<ObjectInfo> {
  const [object] = await listObjects();
  if (!object) throw new Error('В базе нет ни одного объекта строительства');
  return object;
}

/** Объект, выбранный в шапке; если выбора нет или объекта больше нет — первый действующий. */
export async function currentObject(): Promise<ObjectInfo> {
  const code = (await cookies()).get(OBJECT_COOKIE)?.value;
  const chosen = code ? (await listObjects()).find((o) => o.code === code) : undefined;
  return chosen ?? firstObject();
}
