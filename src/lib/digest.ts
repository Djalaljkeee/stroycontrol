// Отчёт в виде простого JSON для эталонного теста.
//
// Всё адресовано кодами (материал, конструктив, ярус), а не id: при переделке
// ядра id поменяются, а цифры по кодам должны остаться прежними. Числа
// округлены до 3 знаков, чтобы эталон не дрожал от порядка суммирования.
import { buildOverrun, overrunCost } from './overrun';
import { buildRebarOrder } from './rebar-order';
import type { Report } from './report';

type Plain = null | boolean | number | string | Plain[] | { [k: string]: Plain };

const round = (n: number): number => {
  const r = Math.round(n * 1000) / 1000;
  return Object.is(r, -0) ? 0 : r;
};

/** Вложенные справочные объекты заменяются кодом — их поля проверяются отдельно. */
const BY_CODE = new Set(['material', 'tier', 'structure']);

function plain(v: unknown): Plain {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? round(v) : String(v);
  if (typeof v === 'string' || typeof v === 'boolean') return v;
  if (v instanceof Date) return null;
  if (Array.isArray(v)) return v.map(plain);
  if (v instanceof Map) throw new Error('Map в дайджесте нужно разворачивать явно');
  const out: { [k: string]: Plain } = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    if (k === 'id' || val instanceof Date) continue;
    if (BY_CODE.has(k) && val && typeof val === 'object' && 'code' in val) {
      out[k] = (val as { code: string }).code;
    } else {
      out[k] = plain(val);
    }
  }
  return out;
}

export function reportDigest(report: Report) {
  const materialCode = new Map(report.materials.map((m) => [m.id, m.code]));
  const structureCode = new Map(report.structures.map((s) => [s.id, s.code]));
  const tierCode = new Map(report.tiers.map((t) => [t.id, t.code]));

  const unique = (codes: string[], what: string) => {
    const dup = codes.find((c, i) => codes.indexOf(c) !== i);
    if (dup) throw new Error(`Код ${what} не уникален: ${dup}`);
  };
  unique(report.structures.map((s) => s.code), 'конструктива');
  unique(report.tiers.map((t) => t.code), 'яруса');
  unique(report.materials.map((m) => m.code), 'материала');

  const byMaterial = (m: Map<number, number>) =>
    Object.fromEntries([...m].filter(([, n]) => Math.abs(n) > 1e-9).map(([id, n]) => [materialCode.get(id)!, round(n)]));

  const rebarOrder = buildRebarOrder(report);
  const overrun = buildOverrun(report);
  const root = report.structures.find((s) => s.parentId == null);
  const rootOrder = root ? rebarOrder.get(root.id) : undefined;

  return {
    // Ключевые цифры, которые видит пользователь, — чтобы diff эталона читался сразу.
    summary: {
      overrunCostRub: Math.round(overrunCost(overrun)),
      rebarToOrderBySkuT: round(rootOrder?.skus.reduce((a, s) => a + s.toDeliver, 0) ?? 0),
      rebarToOrderUnsplitT: round(rootOrder?.unsplit ?? 0),
      rebarToOrderTotalT: round(rootOrder?.total ?? 0),
    },
    materials: report.materials.map((m) => ({
      code: m.code,
      name: m.name,
      kind: m.kind,
      unit: m.unit,
      aggregate: m.aggregateId == null ? null : materialCode.get(m.aggregateId)!,
    })),
    structures: report.structures.map((s) => ({
      code: s.code,
      name: s.name,
      kind: s.kind,
      parent: s.parentId == null ? null : structureCode.get(s.parentId)!,
      tier: s.tierId == null ? null : tierCode.get(s.tierId)!,
      level: s.level,
      subtree: s.subtree.map((id) => structureCode.get(id)!),
    })),
    tiers: report.tiers.map((t) => plain(t)),
    totals: report.totals.map((c) => plain(c)),
    byStructure: Object.fromEntries(
      report.structures.map((s) => {
        const r = report.byStructure.get(s.id);
        return [s.code, r ? plain({ ...r, structure: undefined }) : null];
      }),
    ),
    byTier: report.byTier.map((t) => ({
      tier: t.tier.code,
      rows: plain(t.rows),
      tierOnlyIncoming: byMaterial(t.tierOnlyIncoming),
      blocks: t.blocks.map((b) => ({ structure: b.structure.code, rows: plain(b.rows) })),
    })),
    unallocatedIncoming: byMaterial(report.unallocatedIncoming),
    classConflicts: plain(report.classConflicts),
    overrun: plain(overrun),
    rebarOrder: Object.fromEntries(
      report.structures
        .filter((s) => rebarOrder.has(s.id))
        .map((s) => [s.code, plain(rebarOrder.get(s.id))]),
    ),
  };
}
