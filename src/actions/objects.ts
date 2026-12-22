'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { max, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { auditLog, objects } from '@/db/schema';
import { canView, requireUser } from '@/lib/auth';
import { OBJECT_COOKIE, OBJECT_COOKIE_MAX_AGE } from '@/lib/object-cookie';
import { slugOf } from '@/lib/slug';
import type { ActionState } from './records';

const schema = z.object({
  shortName: z.string().trim().min(1, 'Укажите короткое название').max(40, 'Короткое название — до 40 символов'),
  name: z.string().trim().max(300),
  address: z.string().trim().max(300),
});

/** Заводит пустой объект и сразу переключает на него. */
export async function createObject(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!canView(user, 'users')) return { error: 'Заводить объекты может только администратор' };
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };
  const v = parsed.data;

  const result = await db.transaction(async (tx) => {
    // Два одновременных создания не должны получить один код и порядок.
    await tx.execute(sql`lock table ${objects} in share row exclusive mode`);
    const existing = await tx.select({ code: objects.code, shortName: objects.shortName }).from(objects);
    if (existing.some((o) => o.shortName.toLowerCase() === v.shortName.toLowerCase())) return null;
    const [last] = await tx.select({ value: max(objects.sortOrder) }).from(objects);
    const [row] = await tx
      .insert(objects)
      .values({
        code: slugOf(v.shortName, existing.map((o) => o.code)),
        shortName: v.shortName,
        name: v.name || v.shortName,
        address: v.address || null,
        sortOrder: (last.value ?? 0) + 1,
      })
      .returning();
    await tx.insert(auditLog).values({
      objectId: row.id,
      userId: user.id,
      action: 'create',
      entity: 'object',
      entityId: row.id,
      payload: JSON.stringify(row),
    });
    return row;
  });
  if (!result) return { error: `Объект «${v.shortName}» уже есть` };

  (await cookies()).set(OBJECT_COOKIE, result.code, { path: '/', sameSite: 'lax', maxAge: OBJECT_COOKIE_MAX_AGE });
  redirect('/structures/tree');
}
