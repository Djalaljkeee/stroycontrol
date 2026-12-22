'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireWrite } from '@/lib/auth';
import { currentObject } from '@/lib/objects';
import { addNode, deleteNode, moveNode, shiftNode, TreeError, updateNode } from '@/lib/tree';
import { ELEMENT_KINDS, NODE_TYPES } from '@/lib/tree-rules';
import type { ActionState } from './records';

const text = z
  .string()
  .trim()
  .max(100)
  .optional()
  .transform((v) => v || null);
const id = z.coerce.number().int().positive();
const optionalId = z
  .union([z.literal(''), id])
  .optional()
  .transform((v) => v || null);

const fields = {
  name: z.string().trim().min(1, 'Укажите название').max(200),
  levelFrom: text,
  levelTo: text,
  kind: z
    .enum(ELEMENT_KINDS.map((k) => k.key))
    .optional()
    .transform((v) => v ?? null),
};

/** Права, разбор формы и понятный отказ — общее для всех правок дерева. */
async function run<S extends z.ZodType>(
  schema: S,
  formData: FormData,
  fn: (v: z.output<S>, objectId: number, userId: number) => Promise<string>,
): Promise<ActionState> {
  try {
    const user = await requireWrite('baselines');
    const parsed = schema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { error: parsed.error.issues[0]!.message };
    const object = await currentObject();
    const ok = await fn(parsed.data, object.id, user.id);
    // Названия этажей и конструктивов есть на всех страницах.
    revalidatePath('/', 'layout');
    return { ok };
  } catch (e) {
    if (e instanceof TreeError || (e as Error).message?.startsWith('Роль «')) return { error: (e as Error).message };
    throw e;
  }
}

export async function createNode(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(
    z.object({ ...fields, parentId: optionalId, type: z.enum(NODE_TYPES), stage: text, contractLineId: optionalId }),
    formData,
    async (v, objectId, userId) => {
      await addNode(objectId, userId, v);
      return `Добавлено: ${v.name}`;
    },
  );
}

export async function editNode(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(z.object({ ...fields, id }), formData, async ({ id: nodeId, ...v }, objectId, userId) => {
    await updateNode(objectId, userId, nodeId, v);
    return 'Сохранено';
  });
}

export async function relocateNode(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return run(z.object({ id, parentId: id }), formData, async (v, objectId, userId) => {
    await moveNode(objectId, userId, v.id, v.parentId);
    return 'Перенесено';
  });
}

export async function reorderNode(formData: FormData): Promise<void> {
  const { error } = await run(
    z.object({ id, direction: z.enum(['up', 'down']) }),
    formData,
    async (v, objectId, userId) => {
      await shiftNode(objectId, userId, v.id, v.direction);
      return '';
    },
  );
  if (error) throw new Error(error);
}

export async function removeNode(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let parentId: number | null = null;
  const state = await run(z.object({ id }), formData, async (v, objectId, userId) => {
    parentId = await deleteNode(objectId, userId, v.id);
    return 'Удалено';
  });
  if (state.error) return state;
  redirect(parentId ? `/structures/tree?node=${parentId}` : '/structures/tree');
}
