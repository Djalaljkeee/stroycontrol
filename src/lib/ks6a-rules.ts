// Правила загрузки КС-6а объекта из БД — для разбора файла и экрана настройки.
import { and, asc, eq, isNotNull } from 'drizzle-orm';
import { db } from '@/db';
import { closings, contracts, ks6aLines, materials, norms, structures } from '@/db/schema';
import { kNorm, type MaterialKind, type StructureKind } from '@/domain';
import { n } from './format';
import type { Ks6aRules, StructureRule } from './ks6a';

/** Редакции основного договора по дате; без даты вступления соглашение не участвует. */
export async function loadRevisions(objectId: number): Promise<Ks6aRules['revisions']> {
  const main = db
    .select({ id: contracts.id })
    .from(contracts)
    .where(and(eq(contracts.objectId, objectId), eq(contracts.kind, 'main')));
  const [mainRows, rows] = await Promise.all([
    main,
    db
      .select({ parentId: contracts.parentId, revision: contracts.revision, effectiveFrom: contracts.effectiveFrom })
      .from(contracts)
      .where(
        and(
          eq(contracts.objectId, objectId),
          eq(contracts.kind, 'amendment'),
          isNotNull(contracts.revision),
          isNotNull(contracts.effectiveFrom),
        ),
      )
      .orderBy(asc(contracts.effectiveFrom)),
  ]);
  const mainIds = new Set(mainRows.map((m) => m.id));
  return rows
    .filter((r) => mainIds.has(r.parentId!))
    .map((r) => ({ revision: r.revision!, effectiveFrom: r.effectiveFrom! }));
}

export async function loadKs6aRules(objectId: number): Promise<Ks6aRules> {
  const [structureRows, lineRows, materialRows, normRows, closingRows, revisions] = await Promise.all([
    db.select().from(structures).where(eq(structures.objectId, objectId)).orderBy(asc(structures.sortOrder)),
    db.select().from(ks6aLines).where(eq(ks6aLines.objectId, objectId)).orderBy(asc(ks6aLines.sortOrder), asc(ks6aLines.id)),
    db.select().from(materials),
    db.select().from(norms).where(eq(norms.objectId, objectId)),
    db.select().from(closings).where(and(eq(closings.objectId, objectId), eq(closings.source, 'ks6a'))),
    loadRevisions(objectId),
  ]);
  const materialById = new Map(materialRows.map((m) => [m.id, m]));
  const structureById = new Map(structureRows.map((s) => [s.id, s]));
  const withLines = new Set(lineRows.map((l) => l.structureId));

  const rules: StructureRule[] = structureRows
    .filter((s) => withLines.has(s.id))
    .map((s) => {
      const own = lineRows.filter((l) => l.structureId === s.id);
      return {
        structureCode: s.code,
        // Дочерний конструктив со своими строками КС — отдельная строка договора, а не этаж этой.
        blocks: structureRows
          .filter((c) => c.parentId === s.id && c.tierId != null && !withLines.has(c.id))
          .map((c) => ({ code: c.code, name: c.name })),
        work: own.filter((l) => l.role === 'work').map(({ code, marker, revisions }) => ({ code, marker, revisions })),
        supply: own
          .filter((l) => l.role === 'supply')
          .map(({ code, marker, revisions, materialId }) => {
            const m = materialById.get(materialId!)!;
            return { code, marker, revisions, material: m.code, isRebar: m.kind === 'rebar' };
          }),
      };
    });

  // Подсказка этажа — туда же, куда месяц загружали раньше; если этажей несколько, выбирает человек.
  const targets = new Map<string, Set<string>>();
  for (const c of closingRows) {
    const s = structureById.get(c.structureId)!;
    if (s.parentId == null) continue;
    const key = `${c.period}:${structureById.get(s.parentId)!.code}:${materialById.get(c.materialId)!.code}`;
    targets.set(key, (targets.get(key) ?? new Set()).add(s.code));
  }

  return {
    structures: rules,
    revisions,
    loadedTargets: new Map([...targets].filter(([, t]) => t.size === 1).map(([k, t]) => [k, [...t][0]])),
    kConcrete: kNorm(
      'concrete',
      undefined,
      normRows.map((r) => ({
        materialKind: r.materialKind as MaterialKind,
        structureKind: r.structureKind as StructureKind | null,
        kLoss: n(r.kLoss),
      })),
    ),
  };
}
