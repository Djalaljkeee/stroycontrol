'use server';

import { revalidatePath } from 'next/cache';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { auditLog, closings, deliveries, materials, organizations, pours, structures, tiers } from '@/db/schema';
import { requireWrite } from '@/lib/auth';
import { currentObject } from '@/lib/objects';
import { parseTarget } from '@/lib/targets';
import { buildProtection } from '@/lib/protection';

export type ActionState = { error?: string; ok?: string };

const fail = (error: string): ActionState => ({ error });

/** Числа в формах вводят с запятой — на объекте так привычнее. */
const decimal = z
  .string()
  .trim()
  .min(1, 'Укажите количество')
  .transform((v) => Number(v.replace(',', '.').replace(/\s/g, '')))
  .refine((v) => Number.isFinite(v) && v > 0, 'Количество должно быть положительным числом');

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Укажите дату');

type Target = ReturnType<typeof parseTarget>;

/**
 * Цель из формы, проверенная на принадлежность объекту: чужой или удалённый id даёт
 * null. У конструктива заодно берётся его ярус — чтобы приход, разнесённый на
 * захватку, был виден и в разрезе ярусов.
 */
async function resolveTarget(objectId: number, target: Target): Promise<Target | null> {
  if (target.structureId != null) {
    const [row] = await db
      .select({ tierId: structures.tierId })
      .from(structures)
      .where(and(eq(structures.objectId, objectId), eq(structures.id, target.structureId)));
    return row ? { structureId: target.structureId, tierId: row.tierId } : null;
  }
  if (target.tierId != null) {
    const [row] = await db
      .select({ id: tiers.id })
      .from(tiers)
      .where(and(eq(tiers.objectId, objectId), eq(tiers.id, target.tierId)));
    return row ? target : null;
  }
  return null;
}

function revalidateAll() {
  for (const path of ['/control', '/tiers', '/deliveries', '/closings', '/balance', '/dashboard', '/structures']) {
    revalidatePath(path);
  }
}

async function audit(objectId: number, userId: number, action: string, entity: string, entityId: number, payload: unknown) {
  await db.insert(auditLog).values({
    objectId,
    userId,
    action,
    entity,
    entityId,
    payload: JSON.stringify(payload),
  });
}

// ── Захватки ────────────────────────────────────────────────────────────────

const statusSchema = z.object({
  pourId: z.coerce.number().int().positive(),
  status: z.enum(['planned', 'in_progress', 'done']),
});

export async function setPourStatus(formData: FormData): Promise<void> {
  const user = await requireWrite('pours');
  const v = statusSchema.parse(Object.fromEntries(formData));
  const object = await currentObject();
  const updated = await db
    .update(pours)
    .set({ status: v.status })
    .where(and(eq(pours.objectId, object.id), eq(pours.id, v.pourId)))
    .returning({ id: pours.id });
  if (updated.length === 0) throw new Error('Запись журнала не найдена');
  await audit(object.id, user.id, 'status', 'pour', v.pourId, v);
  revalidatePath('/pours');
  revalidatePath('/balance');
  revalidatePath('/dashboard');
}

// ── Выполнение конструктива ─────────────────────────────────────────────────

const completeSchema = z.object({
  target: z.string().min(1, 'Выберите конструктив'),
  date: isoDate,
  /** Пусто — весь оставшийся объём по проекту. */
  volume: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== '' ? Number(v.replace(',', '.').replace(/\s/g, '')) : null))
    .refine((v) => v == null || (Number.isFinite(v) && v > 0), 'Объём — положительное число'),
  concreteMaterialId: z
    .string()
    .optional()
    .transform((v) => (v && v !== '' ? Number(v) : null)),
  label: z.string().trim().optional(),
  /** «В работе» и «запланирована» в выполнение не идут, пока их не переведут в «залита». */
  status: z.enum(['planned', 'in_progress', 'done']).default('done'),
});

/**
 * Прораб отмечает, что конструктив (или его часть) забетонирован. С этой даты
 * объём ждёт защиты: сметчик должен закрыть его процентовкой этого же месяца.
 */
export async function completeStructure(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let user;
  try {
    user = await requireWrite('pours');
  } catch (e) {
    return fail((e as Error).message);
  }
  const parsed = completeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]!.message);
  const v = parsed.data;
  const { structureId } = parseTarget(v.target);
  if (structureId == null) return fail('Выполнение отмечается на конструктив этажа, а не на этаж целиком');

  const object = await currentObject();
  if (!(await resolveTarget(object.id, { structureId, tierId: null }))) return fail('Конструктив не найден');
  const { rows } = await buildProtection(object.id);
  const candidates = rows.filter(
    (r) => r.structureId === structureId && (v.concreteMaterialId == null || r.materialId === v.concreteMaterialId),
  );
  const row = candidates.find((r) => r.project != null) ?? candidates[0];
  if (!row && v.concreteMaterialId == null) {
    return fail('У конструктива нет проектного объёма — укажите класс бетона и объём');
  }
  if (candidates.length > 1 && v.concreteMaterialId == null) {
    return fail('У конструктива несколько классов бетона — выберите класс');
  }
  const materialId = row?.materialId ?? v.concreteMaterialId!;
  const remaining = row?.project != null ? row.project - row.executed : null;
  const volume = v.volume ?? remaining;
  if (volume == null) return fail('Проектного объёма нет — укажите объём');
  if (volume <= 0.005) return fail('Конструктив уже выполнен полностью');

  const full = remaining != null && volume >= remaining - 0.005;
  const label =
    v.label ||
    (v.status === 'done' ? (full ? 'Выполнен полностью' : 'Частично') : v.status === 'in_progress' ? 'В работе' : 'Запланирована');
  const [created] = await db
    .insert(pours)
    .values({
      objectId: object.id,
      structureId,
      label,
      pouredAt: v.date,
      designVolumeM3: String(volume),
      concreteMaterialId: materialId,
      status: v.status,
      createdBy: user.id,
    })
    .returning({ id: pours.id });

  await audit(object.id, user.id, 'complete', 'pour', created.id, { ...v, structureId, materialId, volume });
  revalidateAll();
  revalidatePath('/pours');
  revalidatePath('/control');
  const amount = `${volume.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} м³`;
  return { ok: v.status === 'done' ? `Отмечено выполнение ${amount}` : `Записана захватка ${amount}` };
}

// ── Приходы ─────────────────────────────────────────────────────────────────

const deliverySchema = z.object({
  date: isoDate,
  materialId: z.coerce.number().int().positive('Выберите материал'),
  quantity: decimal,
  target: z.string().min(1, 'Выберите конструктив'),
  ttnNumber: z.string().trim().optional(),
  supplierId: z
    .union([z.literal(''), z.coerce.number().int().positive()])
    .optional()
    .transform((v) => v || null),
  /** Оси, захватка словами — всё, что не помещается в справочник конструктивов. */
  note: z.string().trim().optional(),
});

export async function createDelivery(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let user;
  try {
    user = await requireWrite('deliveries');
  } catch (e) {
    return fail((e as Error).message);
  }

  const parsed = deliverySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]!.message);
  const v = parsed.data;
  const object = await currentObject();
  const parsedTarget = parseTarget(v.target);

  const [material] = await db.select().from(materials).where(eq(materials.id, v.materialId));
  if (!material) return fail('Материал не найден');

  // Приход вводится сразу на конструктив — это и есть списание, отдельного акта
  // нет. Этаж целиком допустим, когда на площадке не разделили по конструктивам.
  if (parsedTarget.structureId == null && parsedTarget.tierId == null) {
    return fail('Укажите конструктив или этаж: приход сразу списывается на него');
  }
  const target = await resolveTarget(object.id, parsedTarget);
  if (!target) return fail('Конструктив или этаж не найден');
  if (material.kind === 'rebar' && material.isAggregate) {
    return fail('Приход арматуры вводится по конкретному диаметру, а не общей позицией');
  }
  if (v.supplierId != null) {
    const [supplier] = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.id, v.supplierId));
    if (!supplier) return fail('Поставщик не найден в справочнике');
  }

  const [row] = await db
    .insert(deliveries)
    .values({
      objectId: object.id,
      date: v.date,
      materialId: v.materialId,
      quantity: String(v.quantity),
      structureId: target.structureId,
      tierId: target.tierId,
      ttnNumber: v.ttnNumber || null,
      supplierId: v.supplierId,
      note: v.note || null,
      createdBy: user.id,
    })
    .returning({ id: deliveries.id });

  await audit(object.id, user.id, 'create', 'delivery', row.id, v);
  revalidateAll();
  const where = target.structureId != null ? 'на конструктив' : 'на этаж';
  return { ok: `Приход ${v.quantity} ${material.unit} записан и списан ${where}` };
}

const allocateSchema = z.object({
  deliveryId: z.coerce.number().int().positive(),
  target: z.string().min(1, 'Выберите, куда разнести'),
});

/**
 * Разнесение прихода: на конструктив (это и есть списание) или на ярус целиком.
 * Повторное разнесение уточняет прежнее — например, приход «на ярус 2» переносится
 * на «стены +5,920», когда прораб сверил ТТН с захватками.
 */
export async function allocateDelivery(formData: FormData): Promise<void> {
  const user = await requireWrite('allocate');
  const v = allocateSchema.parse(Object.fromEntries(formData));
  const object = await currentObject();
  const target = await resolveTarget(object.id, parseTarget(v.target));
  if (!target) throw new Error('Не выбрано, куда разнести');

  const updated = await db
    .update(deliveries)
    .set({ structureId: target.structureId, tierId: target.tierId, pourId: null, needsAllocation: false })
    .where(and(eq(deliveries.objectId, object.id), eq(deliveries.id, v.deliveryId)))
    .returning({ id: deliveries.id });
  if (updated.length === 0) throw new Error('Приход не найден');

  await audit(object.id, user.id, 'allocate', 'delivery', v.deliveryId, { ...v, ...target });
  revalidateAll();
}

// ── Процентовка ─────────────────────────────────────────────────────────────

const closingSchema = z.object({
  /** Месяц из <input type="month">: '2026-11'. Хранится последним днём месяца. */
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Укажите месяц'),
  target: z.string().min(1, 'Выберите конструктив'),
  materialId: z.coerce.number().int().positive('Выберите материал'),
  quantity: decimal,
  designQuantity: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== '' ? Number(v.replace(',', '.').replace(/\s/g, '')) : null))
    .refine((v) => v == null || (Number.isFinite(v) && v > 0), 'Объём конструктива — положительное число'),
  document: z.string().trim().optional(),
});

/**
 * Запись процентовки за месяц: сколько закрыто перед заказчиком по строке КС-6а.
 * Количество — в единицах строки поставки (м3 закупки, т арматуры); объём
 * конструктива — по строке работ, от него считается выполнение.
 */
export async function createClosing(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let user;
  try {
    user = await requireWrite('closings');
  } catch (e) {
    return fail((e as Error).message);
  }

  const parsed = closingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]!.message);
  const v = parsed.data;
  const { structureId } = parseTarget(v.target);
  if (structureId == null) return fail('Процентовка закрывается на конструктив или захватку, а не на этаж');
  const object = await currentObject();
  if (!(await resolveTarget(object.id, { structureId, tierId: null }))) return fail('Конструктив не найден');

  const [material] = await db.select().from(materials).where(eq(materials.id, v.materialId));
  if (!material) return fail('Материал не найден');
  if (material.kind === 'concrete' && v.designQuantity == null) {
    return fail('Для бетона укажите и объём конструктива по строке работ — от него считается выполнение');
  }

  const [year, month] = v.month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);

  const [row] = await db
    .insert(closings)
    .values({
      objectId: object.id,
      period: lastDay,
      structureId,
      materialId: v.materialId,
      quantity: String(v.quantity),
      designQuantity: v.designQuantity != null ? String(v.designQuantity) : null,
      document: v.document || null,
      createdBy: user.id,
    })
    .returning({ id: closings.id });

  await audit(object.id, user.id, 'create', 'closing', row.id, v);
  revalidateAll();
  return { ok: `Запроцентовано ${v.quantity} ${material.unit} за ${v.month}` };
}
