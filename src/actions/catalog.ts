'use server';

import { revalidatePath } from 'next/cache';
import { and, eq, ne, sql } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { db } from '@/db';
import { auditLog, materials, organizations, units, workTypes } from '@/db/schema';
import { requireWrite } from '@/lib/auth';
import { isInn } from '@/lib/inn';
import { CONCRETE_CLASSES, concreteOf, REBAR_CLASSES, rebarOf } from '@/lib/materials';
import type { ActionState } from './records';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Отказ, который показывают пользователю; транзакция откатывается. */
class CatalogError extends Error {}

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);
const id = z.coerce.number().int().positive();
const name = z.string().trim().min(1, 'Укажите название').max(200);
const externalCode = optional(100);
const isActive = z.literal('on').optional().transform((v) => v === 'on');
const inn = optional(12).refine((v) => v == null || isInn(v), 'ИНН с ошибкой: проверьте цифры');

/** Права, разбор формы, запись в журнал и понятный отказ — общее для всех справочников. */
async function run<S extends z.ZodType>(
  schema: S,
  formData: FormData,
  entity: string,
  action: 'create' | 'update',
  fn: (tx: Tx, v: z.output<S>) => Promise<{ id: number | null; ok: string; before?: unknown }>,
): Promise<ActionState> {
  let user;
  try {
    user = await requireWrite('catalog');
  } catch (e) {
    return { error: (e as Error).message };
  }
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };
  try {
    const { ok } = await db.transaction(async (tx) => {
      // Проверка «уже есть» и запись — по одной: справочники правят редко.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('catalog'))`);
      const result = await fn(tx, parsed.data);
      await tx.insert(auditLog).values({
        userId: user.id,
        action,
        entity,
        entityId: result.id,
        payload: JSON.stringify({ before: result.before, after: parsed.data }),
      });
      return result;
    });
    revalidatePath('/', 'layout');
    return { ok };
  } catch (e) {
    if (e instanceof CatalogError) return { error: e.message };
    throw e;
  }
}

/** Отказывает, если значение уже занято другой записью; регистр не важен. */
async function assertFree(
  tx: Tx,
  table: PgTable & { id: PgColumn; name: PgColumn },
  column: PgColumn,
  value: string | null,
  label: string,
  selfId = 0,
) {
  if (value == null) return;
  const [taken] = await tx
    .select({ name: table.name })
    .from(table as PgTable)
    .where(and(sql`lower(${column}) = lower(${value})`, ne(table.id, selfId)));
  if (taken) throw new CatalogError(`${label} «${value}» уже есть${taken.name === value ? '' : `: ${taken.name}`}`);
}

async function assertUnit(tx: Tx, code: string) {
  const [unit] = await tx.select().from(units).where(eq(units.code, code));
  if (!unit) throw new CatalogError('Выберите единицу измерения');
}

// ── Материалы ───────────────────────────────────────────────────────────────

const newMaterial = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('concrete'), concreteClass: z.enum(CONCRETE_CLASSES, 'Выберите класс бетона'), externalCode }),
  z.object({
    kind: z.literal('rebar'),
    rebarDiameter: z.coerce.number().int().min(3, 'Укажите диаметр').max(80),
    rebarClass: z.enum(REBAR_CLASSES, 'Выберите класс стали'),
    externalCode,
  }),
  z.object({ kind: z.literal('other'), name, unit: z.string(), externalCode }),
]);

export async function createMaterial(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(newMaterial, formData, 'material', 'create', async (tx, v) => {
    let values: typeof materials.$inferInsert;
    if (v.kind === 'concrete') {
      values = { ...concreteOf(v.concreteClass), kind: 'concrete', unit: 'м3', concreteClass: v.concreteClass };
    } else if (v.kind === 'rebar') {
      const [aggregate] = await tx.select().from(materials).where(eq(materials.isAggregate, true));
      if (!aggregate) throw new CatalogError('Нет общей позиции «Арматура в ассортименте»');
      const { rebarDiameter, rebarClass } = v;
      values = {
        ...rebarOf(rebarDiameter, rebarClass),
        kind: 'rebar',
        unit: aggregate.unit,
        rebarDiameter,
        rebarClass,
        aggregateId: aggregate.id,
      };
    } else {
      await assertUnit(tx, v.unit);
      const [last] = await tx.select({ value: sql<number>`coalesce(max(${materials.id}), 0)` }).from(materials);
      values = { code: `OTHER_${last.value + 1}`, name: v.name, kind: 'other', unit: v.unit };
    }
    await assertFree(tx, materials, materials.name, values.name, 'Материал');
    await assertFree(tx, materials, materials.externalCode, v.externalCode, 'Код 1С');
    const [row] = await tx.insert(materials).values({ ...values, externalCode: v.externalCode }).returning({ id: materials.id });
    return { id: row.id, ok: `Добавлено: ${values.name}` };
  });
}

export async function editMaterial(_prev: ActionState, formData: FormData): Promise<ActionState> {
  // Название бетона и арматуры собрано из марки и не правится.
  return run(z.object({ id, name: name.optional(), externalCode, isActive }), formData, 'material', 'update', async (tx, v) => {
    const [before] = await tx.select().from(materials).where(eq(materials.id, v.id));
    if (!before) throw new CatalogError('Материал не найден');
    if (before.isAggregate && !v.isActive) throw new CatalogError('По общей позиции арматуры идут расчёты — скрыть нельзя');
    const next = before.kind === 'other' && v.name ? v.name : before.name;
    await assertFree(tx, materials, materials.name, next, 'Материал', v.id);
    await assertFree(tx, materials, materials.externalCode, v.externalCode, 'Код 1С', v.id);
    await tx
      .update(materials)
      .set({ name: next, externalCode: v.externalCode, isActive: v.isActive })
      .where(eq(materials.id, v.id));
    return { id: v.id, ok: 'Сохранено', before };
  });
}

// ── Виды работ ──────────────────────────────────────────────────────────────

export async function createWorkType(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(z.object({ name, unit: z.string(), externalCode }), formData, 'work_type', 'create', async (tx, v) => {
    await assertUnit(tx, v.unit);
    await assertFree(tx, workTypes, workTypes.name, v.name, 'Вид работ');
    await assertFree(tx, workTypes, workTypes.externalCode, v.externalCode, 'Код 1С');
    const [row] = await tx.insert(workTypes).values(v).returning({ id: workTypes.id });
    return { id: row.id, ok: `Добавлено: ${v.name}` };
  });
}

export async function editWorkType(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(z.object({ id, name, externalCode, isActive }), formData, 'work_type', 'update', async (tx, v) => {
    const [before] = await tx.select().from(workTypes).where(eq(workTypes.id, v.id));
    if (!before) throw new CatalogError('Вид работ не найден');
    await assertFree(tx, workTypes, workTypes.name, v.name, 'Вид работ', v.id);
    await assertFree(tx, workTypes, workTypes.externalCode, v.externalCode, 'Код 1С', v.id);
    const { id: rowId, ...values } = v;
    await tx.update(workTypes).set(values).where(eq(workTypes.id, rowId));
    return { id: rowId, ok: 'Сохранено', before };
  });
}

// ── Контрагенты ─────────────────────────────────────────────────────────────

const organization = { name, inn, note: optional(500), externalCode };

export async function createOrganization(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(z.object(organization), formData, 'organization', 'create', async (tx, v) => {
    await assertFree(tx, organizations, organizations.name, v.name, 'Контрагент');
    await assertFree(tx, organizations, organizations.inn, v.inn, 'ИНН');
    await assertFree(tx, organizations, organizations.externalCode, v.externalCode, 'Код 1С');
    const [row] = await tx.insert(organizations).values(v).returning({ id: organizations.id });
    return { id: row.id, ok: `Добавлено: ${v.name}` };
  });
}

export async function editOrganization(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(z.object({ id, ...organization, isActive }), formData, 'organization', 'update', async (tx, v) => {
    const [before] = await tx.select().from(organizations).where(eq(organizations.id, v.id));
    if (!before) throw new CatalogError('Контрагент не найден');
    await assertFree(tx, organizations, organizations.name, v.name, 'Контрагент', v.id);
    await assertFree(tx, organizations, organizations.inn, v.inn, 'ИНН', v.id);
    await assertFree(tx, organizations, organizations.externalCode, v.externalCode, 'Код 1С', v.id);
    const { id: rowId, ...values } = v;
    await tx.update(organizations).set(values).where(eq(organizations.id, rowId));
    return { id: rowId, ok: 'Сохранено', before };
  });
}

// ── Единицы ─────────────────────────────────────────────────────────────────

export async function createUnit(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const schema = z.object({
    code: z.string().trim().min(1, 'Укажите обозначение').max(12, 'Обозначение — до 12 символов'),
    name,
    okei: optional(4).refine((v) => v == null || /^\d{3,4}$/.test(v), 'Код ОКЕИ — 3 или 4 цифры'),
  });
  return run(schema, formData, 'unit', 'create', async (tx, v) => {
    for (const u of await tx.select().from(units)) {
      if (u.code.toLowerCase() === v.code.toLowerCase()) throw new CatalogError(`Единица «${u.code}» уже есть`);
      if (v.okei && u.okei === v.okei) throw new CatalogError(`Код ОКЕИ ${v.okei} уже у единицы «${u.code}»`);
    }
    await tx.insert(units).values(v);
    return { id: null, ok: `Добавлено: ${v.code}` };
  });
}
