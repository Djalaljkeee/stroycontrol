import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { conflictOf, linesIn, parseKs6aWorkbook, planSheet, sheetMeta, type Ks6aRules } from '@/lib/ks6a';
import { ks6aLinesOf, loadMapping, type Ks6aSheet } from '../../scripts/import/lib';

// Тот же файл, из которого сделан data/extracted/ks6a.json: разбор в браузерной
// форме должен давать то же, что python-экстрактор, и ту же процентовку, что import:all.
const book = parseKs6aWorkbook(readFileSync('data/source/КС-6а_ДС5.xls'));
const extracted = JSON.parse(readFileSync('data/extracted/ks6a.json', 'utf8')) as Record<string, Ks6aSheet>;

// Те же правила, что импорт пишет в ks6a_lines; из БД их читает loadKs6aRules
// (проверяется в tests/integration).
const mapping = loadMapping();
const lines = ks6aLinesOf(mapping);
const rules: Ks6aRules = {
  structures: mapping.structures.map((s) => ({
    structureCode: s.code,
    blocks: (s.blocks ?? []).map(({ code, name }) => ({ code, name })),
    work: lines.filter((l) => l.structure === s.code && l.role === 'work'),
    supply: lines
      .filter((l) => l.structure === s.code && l.role === 'supply')
      .map((l) => ({ ...l, material: l.material!, isRebar: l.material === 'REBAR' })),
  })),
  revisions: mapping.revisions.sheets.map(({ revision, effectiveFrom }) => ({ revision, effectiveFrom })),
  loadedTargets: new Map([['2026-10-31:3.2-columns:CONCRETE_B30', '3.2-columns-T1']]),
  kConcrete: 1.05,
};

describe('КС-6а из Excel', () => {
  it('находит только листы с таблицей', () => {
    expect(book.map((s) => s.name)).toEqual(Object.keys(extracted));
  });

  it('читает строки и помесячные объёмы как экстрактор', () => {
    for (const sheet of book) {
      const ref = extracted[sheet.name];
      expect(sheet.months).toEqual(ref.months);
      expect(sheet.rows.map((r) => [r.code, r.name, r.monthly])).toEqual(
        ref.rows.map((r) => [r.code, r.name, r.monthly]),
      );
    }
  });

  it('раскладывает ДС5 по месяцам так же, как импорт', () => {
    const sheet = book.find((s) => s.name === '31.10.2026 по ДС5')!;
    const meta = sheetMeta(sheet.name, rules.revisions);
    expect(meta).toEqual({ revision: 'ДС5', factThrough: '2026-10-31', warning: null });
    const plan = planSheet(sheet, meta.revision, meta.factThrough, rules);
    const summary = plan.map((m) => [m.period, m.rows.length, Math.round(m.rows.reduce((a, r) => a + r.quantity, 0) * 100) / 100]);
    expect(summary).toEqual([
      ['2026-07-31', 4, 257.4],
      ['2026-08-31', 12, 1537.94],
      ['2026-09-30', 8, 1356.43],
      ['2026-10-31', 8, 1021.56],
    ]);
    const oct = plan.find((m) => m.period === '2026-10-31')!;
    expect(oct.rows.find((r) => r.ks6aCode === '3.2.2.')).toMatchObject({
      structureCode: '3.2-columns',
      defaultTarget: '3.2-columns-T1',
      material: 'CONCRETE_B30',
      quantity: 77.85,
      design: 74.14,
    });
  });

  it('редакция и дата — из имени листа', () => {
    const meta = (name: string) => sheetMeta(name, rules.revisions);
    for (const s of mapping.revisions.sheets) expect(meta(s.sheet)).toMatchObject({ revision: s.revision, factThrough: s.factThrough });
    expect(meta('30.11.2026 по ДС5')).toEqual({ revision: 'ДС5', factThrough: '2026-11-30', warning: null });
    expect(meta('30.11.2026')).toMatchObject({ revision: 'ДС5' });
    expect(meta('31.12.2026 по ДС6').revision).toBe('ДС5');
    expect(meta('31.12.2026 по ДС6').warning).toContain('ДС6');
    expect(sheetMeta('Лист1', [])).toEqual({ revision: 'договор', factThrough: null, warning: null });
  });

  it('правило с явной редакцией важнее общего', () => {
    const slab = rules.structures.find((s) => s.structureCode === '3.1-slab')!;
    const concrete = (rev: string) => linesIn(slab.supply, rev).filter((l) => !l.isRebar).map((l) => l.material);
    expect(concrete('ДС2')).toEqual(['CONCRETE_B25']);
    expect(concrete('ДС5')).toEqual(['CONCRETE_B30']);
  });

  it('одну строку КС нельзя привязать дважды в одной редакции', () => {
    const own = lines.map((l) => ({ ...l, structureCode: l.structure }));
    // Правила ЛПК между собой не конфликтуют.
    own.forEach((l, i) => expect(conflictOf(l, own.filter((_, j) => j !== i))).toBeNull());

    const line = { structureCode: 'x', role: 'supply', code: '3.2.2', marker: null, revisions: null };
    expect(conflictOf(line, own)).toContain('3.2-columns');
    expect(conflictOf({ ...line, role: 'work' }, own)).toBeNull();
    expect(conflictOf({ ...line, code: '3.2.8', revisions: ['ДС5'] }, own)).toContain('3.2-walls-kj0');
    expect(conflictOf({ ...line, code: '3.2.8', marker: 'КЖ2', revisions: ['ДС5'] }, own)).toBeNull();
    expect(conflictOf({ ...line, code: '3.1.13', structureCode: '3.1-slab', revisions: ['ДС3'] }, own)).toBeNull();
    expect(conflictOf({ ...line, code: '3.1.13', structureCode: '3.1-slab', revisions: ['ДС2'] }, own)).toContain('ДС2');
  });
});
