'use server';

import { revalidatePath } from 'next/cache';
import { and, eq, isNull, max, ne, notInArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { auditLog, ks6aLines, materials, objects, structures } from '@/db/schema';
import { requireWrite } from '@/lib/auth';
import { loadRevisions } from '@/lib/ks6a-rules';
import { currentObject } from '@/lib/objects';
import { conflictOf } from '@/lib/ks6a';
import { normalizeCode } from '../../scripts/import/lib';
import type { ActionState } from './records';

const schema = z.object({
  structureId: z.coerce.number().int().positive('Выберите конструктив'),
  role: z.enum(['work', 'supply']),
  code: z
    .string()
    .transform(normalizeCode)
    .pipe(z.string().regex(/^[\p{L}\d]+([.\-/][\p{L}\d]+)*$/u, 'Номер строки — как в КС-6а, например 3.2.8')),
  marker: z.string().trim().max(100).optional(),
  materialId: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null)),
});

export async function addKs6aLine(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let user;
  try {
    user = await requireWrite('closings');
  } catch (e) {
    return { error: (e as Error).message };
  }
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };
  const v = parsed.data;
  if (v.role === 'supply' && !v.materialId) return { error: 'У строки поставки укажите материал' };

  const object = await currentObject();
  const picked = formData.getAll('revisions').map(String);
  const known = (await loadRevisions(object.id)).map((r) => r.revision);
  if (picked.some((r) => !known.includes(r))) return { error: 'Такой редакции в договоре объекта нет' };

  const [structure] = await db
    .select({ id: structures.id, code: structures.code })
    .from(structures)
    .where(
      and(
        eq(structures.objectId, object.id),
        eq(structures.id, v.structureId),
        notInArray(structures.kind, ['object', 'section']),
      ),
    );
  if (!structure) return { error: 'Конструктив не найден' };
  if (v.role === 'supply') {
    // Отдельные диаметры КС-6а не закрывает — только арматуру общим тоннажом.
    const [m] = await db
      .select({ id: materials.id })
      .from(materials)
      .where(and(eq(materials.id, v.materialId!), isNull(materials.aggregateId), ne(materials.kind, 'other')));
    if (!m) return { error: 'Выберите класс бетона или арматуру общей позицией' };
  }

  const line = {
    structureCode: structure.code,
    role: v.role,
    code: v.code,
    marker: v.marker || null,
    revisions: picked.length ? known.filter((r) => picked.includes(r)) : null,
  };

  return db.transaction(async (tx) => {
    // Проверка пересечений и вставка — по одному на объект.
    await tx.select({ id: objects.id }).from(objects).where(eq(objects.id, object.id)).for('update');
    const existing = await tx
      .select({
        structureCode: structures.code,
        role: ks6aLines.role,
        code: ks6aLines.code,
        marker: ks6aLines.marker,
        revisions: ks6aLines.revisions,
      })
      .from(ks6aLines)
      .innerJoin(structures, eq(structures.id, ks6aLines.structureId))
      .where(eq(ks6aLines.objectId, object.id));
    const conflict = conflictOf(line, existing);
    if (conflict) return { error: conflict };

    const [last] = await tx
      .select({ value: max(ks6aLines.sortOrder) })
      .from(ks6aLines)
      .where(eq(ks6aLines.objectId, object.id));
    const [row] = await tx
      .insert(ks6aLines)
      .values({
        objectId: object.id,
        structureId: structure.id,
        role: line.role,
        code: line.code,
        marker: line.marker,
        materialId: v.role === 'supply' ? v.materialId : null,
        revisions: line.revisions,
        sortOrder: (last?.value ?? 0) + 1,
      })
      .returning({ id: ks6aLines.id });
    await tx.insert(auditLog).values({
      objectId: object.id,
      userId: user.id,
      action: 'create',
      entity: 'ks6a_line',
      entityId: row.id,
      payload: JSON.stringify(line),
    });
    revalidatePath('/closings/rules');
    return { ok: `Строка ${line.code} привязана к ${structure.code}` };
  });
}

export async function deleteKs6aLine(formData: FormData): Promise<void> {
  const user = await requireWrite('closings');
  const id = z.coerce.number().int().positive().parse(formData.get('id'));
  const object = await currentObject();
  await db.transaction(async (tx) => {
    const [row] = await tx
      .delete(ks6aLines)
      .where(and(eq(ks6aLines.objectId, object.id), eq(ks6aLines.id, id)))
      .returning();
    if (!row) return;
    await tx.insert(auditLog).values({
      objectId: object.id,
      userId: user.id,
      action: 'delete',
      entity: 'ks6a_line',
      entityId: id,
      payload: JSON.stringify(row),
    });
  });
  revalidatePath('/closings/rules');
}
