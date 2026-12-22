// Загрузка заполненной КС-6а из Excel: разбор листов и раскладка закрытого за
// месяц объёма по правилам объекта (таблица ks6a_lines). Без обращений к БД: правила
// загружает loadKs6aRules, идентификаторы подставляет серверное действие.
import * as XLSX from 'xlsx';
import { findKs6aRow, monthToDate, type Ks6aRow, type Ks6aSheet } from '../../scripts/import/lib';

export interface LineRef {
  code: string;
  marker: string | null;
  /** null — во всех редакциях. */
  revisions: string[] | null;
}

export interface StructureRule {
  structureCode: string;
  /** Захватки этажей, если строка КС на несколько этажей. */
  blocks: { code: string; name: string }[];
  work: LineRef[];
  supply: (LineRef & { material: string; isRebar: boolean })[];
}

export interface Ks6aRules {
  structures: StructureRule[];
  /** Редакции договора по возрастанию даты; последняя — действующая. */
  revisions: { revision: string; effectiveFrom: string }[];
  /** 'период:конструктив:материал' → захватка, на которую этот месяц уже загружали. */
  loadedTargets: Map<string, string>;
  /** Нормативный коэффициент бетона — для строк, у которых нет строки работ в м³. */
  kConcrete: number;
}

/** У объекта без доп. соглашений объёмы идут по самому договору. */
export const BASE_REVISION = 'договор';

const refOf = (l: LineRef) => (l.marker ? `${l.code}#${l.marker}` : l.code);

/**
 * Строки, действующие в редакции. На одну строку КС правило с явно указанной
 * редакцией важнее общего.
 */
export function linesIn<T extends LineRef>(lines: T[], revision: string): T[] {
  const active = lines.filter((l) => l.revisions == null || l.revisions.includes(revision));
  const explicit = new Set(active.filter((l) => l.revisions != null).map(refOf));
  return active.filter((l) => l.revisions != null || !explicit.has(refOf(l)));
}

export interface ParsedSheet extends Ks6aSheet {
  name: string;
}

type Cell = string | number | null;

function cellValue(ws: XLSX.WorkSheet, r: number, c: number): Cell {
  const cell = ws[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject | undefined;
  if (!cell || cell.v == null) return null;
  if (typeof cell.v === 'number') return cell.v;
  const s = String(cell.v).trim();
  return s === '' ? null : s;
}

/** Числа в КС местами записаны текстом: '1 736', '80,1'. */
function num(v: Cell): number | null {
  if (v == null) return null;
  if (typeof v === 'number') return v;
  const n = Number(v.replace(/[\s ]/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

const str = (v: Cell) => (v == null ? null : String(v).trim() || null);

/**
 * Листы с таблицей КС-6а: шапка «№ п/п» в первой колонке, под ней строка
 * «объем / стоимость», затем данные. Пара колонок на месяц начинается с H.
 * Титульные листы формы («стр1», «стр2») пропускаются.
 */
export function parseKs6aWorkbook(data: ArrayBuffer | Buffer): ParsedSheet[] {
  const wb = XLSX.read(data, { type: Buffer.isBuffer(data) ? 'buffer' : 'array' });
  const out: ParsedSheet[] = [];
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    if (!ws?.['!ref']) continue;
    const range = XLSX.utils.decode_range(ws['!ref']);
    let header = -1;
    for (let r = 0; r <= Math.min(range.e.r, 15); r++) {
      if (str(cellValue(ws, r, 0)) === '№ п/п') {
        header = r;
        break;
      }
    }
    if (header < 0 || range.e.c < 9) continue;

    const months: { label: string; col: number }[] = [];
    for (let c = 7; c <= range.e.c; c += 2) {
      const label = str(cellValue(ws, header, c));
      if (label && label !== 'Остаток' && monthToDate(label)) months.push({ label, col: c });
    }
    const rows: Ks6aRow[] = [];
    for (let r = header + 2; r <= range.e.r; r++) {
      const rowName = str(cellValue(ws, r, 2));
      if (!rowName) continue;
      const monthly: Ks6aRow['monthly'] = [];
      for (const m of months) {
        const v = num(cellValue(ws, r, m.col));
        if (v) monthly.push({ month: m.label, volume: v });
      }
      rows.push({
        row: r,
        code: str(cellValue(ws, r, 1)),
        name: rowName,
        unit: str(cellValue(ws, r, 3)),
        quantity: num(cellValue(ws, r, 4)),
        unitPrice: num(cellValue(ws, r, 5)),
        total: num(cellValue(ws, r, 6)),
        monthly,
        remainder: null,
      });
    }
    out.push({ name, months: months.map((m) => m.label), rows });
  }
  return out;
}

interface RuleLine extends LineRef {
  structureCode: string;
  role: string;
}

/**
 * Почему правило нельзя добавить: та же строка КС в той же редакции уже привязана,
 * и её объём посчитался бы дважды. У одного конструктива общее правило и правило
 * с явной редакцией уживаются — действует второе.
 */
export function conflictOf(line: RuleLine, existing: RuleLine[]): string | null {
  for (const e of existing) {
    if (e.role !== line.role || e.code !== line.code) continue;
    // Метка без пары: '3.2.8' и '3.2.8#КЖ1' указывают на одну и ту же строку.
    if (e.marker !== line.marker && e.marker != null && line.marker != null) continue;
    const same = e.structureCode === line.structureCode && e.marker === line.marker;
    const overlap =
      e.revisions == null || line.revisions == null
        ? !same || e.revisions === line.revisions
        : e.revisions.some((r) => line.revisions!.includes(r));
    if (overlap) {
      return `Строка ${refOf(e)} уже привязана к ${e.structureCode} (${e.revisions?.join(', ') ?? 'все редакции'})`;
    }
  }
  return null;
}

/**
 * Редакция ДС и дата, по которую объёмы — факт, из имени листа «31.10.2026 по ДС5».
 * Без номера ДС берётся редакция, действовавшая на дату листа; неизвестное ДС
 * читается по действующей редакции, с предупреждением.
 */
export function sheetMeta(
  name: string,
  revisions: Ks6aRules['revisions'],
): { revision: string; factThrough: string | null; warning: string | null } {
  const current = revisions.at(-1)?.revision ?? BASE_REVISION;
  const d = /(\d{2})\.(\d{2})\.(\d{4})/.exec(name);
  const factThrough = d ? `${d[3]}-${d[2]}-${d[1]}` : null;
  const ds = /ДС\s*\d+/i.exec(name)?.[0].replace(/\s/g, '').toUpperCase();
  if (ds) {
    if (revisions.some((r) => r.revision === ds)) return { revision: ds, factThrough, warning: null };
    return { revision: current, factThrough, warning: `${ds} в договоре объекта не заведено — строки разобраны по правилам «${current}»` };
  }
  const onDate = factThrough ? revisions.filter((r) => r.effectiveFrom <= factThrough).at(-1)?.revision : undefined;
  return { revision: onDate ?? current, factThrough, warning: null };
}

export interface PlannedRow {
  /** Строка КС-6а поставки. */
  ks6aCode: string;
  ks6aName: string;
  unit: string | null;
  /** Строка договора (конструктив правила). */
  structureCode: string;
  /** Захватки этажей, если строка КС на несколько этажей, — выбирается одна. */
  blocks: { code: string; name: string }[];
  /** Захватка, куда этот месяц уже загружали, или сам конструктив, если блоков нет. */
  defaultTarget: string | null;
  material: string;
  quantity: number;
  /** Объём конструктива по строке работ, м³; у арматуры нет. */
  design: number | null;
}

export interface PlannedMonth {
  period: string;
  label: string;
  rows: PlannedRow[];
  warnings: string[];
}

/** Что закрыто в каждом месяце листа, разложенное по конструктивам. */
export function planSheet(
  sheet: Ks6aSheet,
  revision: string,
  factThrough: string | null,
  rules: Ks6aRules,
): PlannedMonth[] {
  const months = sheet.months
    .map((label) => ({ label, period: monthToDate(label)! }))
    .filter((m) => factThrough == null || m.period <= factThrough);
  const used = new Set<number>();
  const result: PlannedMonth[] = months.map((m) => ({ ...m, rows: [], warnings: [] }));
  const byPeriod = new Map(result.map((m) => [m.period, m]));
  const generalWarnings: string[] = [];

  const find = (ref: string): Ks6aRow | null => {
    try {
      return findKs6aRow(sheet.rows, ref);
    } catch (e) {
      generalWarnings.push((e as Error).message);
      return null;
    }
  };
  const volumeIn = (row: Ks6aRow, label: string) => row.monthly.find((x) => x.month === label)?.volume ?? 0;

  for (const s of rules.structures) {
    const workRows = linesIn(s.work, revision)
      .map((l) => find(refOf(l)))
      .filter((r): r is Ks6aRow => r != null);
    for (const r of workRows) used.add(r.row);

    for (const sup of linesIn(s.supply, revision)) {
      const row = find(refOf(sup));
      if (!row) continue;
      used.add(row.row);
      for (const m of months) {
        const quantity = volumeIn(row, m.label);
        if (!quantity) continue;
        const workVolume = workRows.reduce((acc, r) => acc + volumeIn(r, m.label), 0);
        const design =
          sup.isRebar ? null : workRows.length === 0 ? quantity / rules.kConcrete : workVolume || null;
        byPeriod.get(m.period)!.rows.push({
          ks6aCode: row.code ?? '',
          ks6aName: row.name,
          unit: row.unit,
          structureCode: s.structureCode,
          blocks: s.blocks,
          defaultTarget: s.blocks.length
            ? (rules.loadedTargets.get(`${m.period}:${s.structureCode}:${sup.material}`) ?? null)
            : s.structureCode,
          material: sup.material,
          quantity,
          design,
        });
      }
    }
  }

  // Строки поставки бетона и арматуры с объёмом, которых нет в правилах, —
  // значит, в ДС появилась новая строка, и её нужно описать, иначе объём потеряется.
  for (const row of sheet.rows) {
    if (used.has(row.row) || !/^Поставка (бетона|арматуры)/i.test(row.name)) continue;
    for (const m of months) {
      if (volumeIn(row, m.label)) {
        byPeriod
          .get(m.period)!
          .warnings.push(`Строка ${row.code ?? ''} «${row.name}» не сопоставлена конструктиву — не загрузится`);
      }
    }
  }
  for (const m of result) m.warnings.unshift(...generalWarnings);
  return result.filter((m) => m.rows.length > 0 || m.warnings.length > 0);
}
