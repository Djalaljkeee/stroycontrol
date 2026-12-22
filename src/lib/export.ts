import ExcelJS from 'exceljs';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { closings, deliveries, issues, materials, organizations, pours, structures, tiers } from '@/db/schema';
import { buildReport } from '@/lib/report';
import { buildOverrun, overrunByMaterial } from '@/lib/overrun';
import { n } from '@/lib/format';

const HEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFEFF2F6' },
};

function styleHeader(row: ExcelJS.Row) {
  row.font = { bold: true, size: 10 };
  row.alignment = { vertical: 'middle', wrapText: true };
  row.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.border = { bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } } };
  });
}

function autoWidth(sheet: ExcelJS.Worksheet, widths: number[]) {
  widths.forEach((w, i) => {
    sheet.getColumn(i + 1).width = w;
  });
}

/**
 * Выгрузка в Excel.
 *
 * Последним листом идёт «приходы (как было)» — та же матрица «материал × даты»,
 * что и в исходном файле. Он нужен, чтобы выгрузку можно было сверить с
 * привычной таблицей строка в строку, пока пилот не заменил её окончательно.
 */
export async function buildWorkbook(objectId: number): Promise<ExcelJS.Workbook> {
  const [report, structureRows, materialRows, pourRows, deliveryRows, issueRows, tierRows, closingRows, organizationRows] =
    await Promise.all([
      buildReport(objectId),
      db.select().from(structures).where(eq(structures.objectId, objectId)).orderBy(asc(structures.sortOrder)),
      db.select().from(materials).orderBy(asc(materials.id)),
      db.select().from(pours).where(eq(pours.objectId, objectId)).orderBy(asc(pours.pouredAt)),
      db.select().from(deliveries).where(eq(deliveries.objectId, objectId)).orderBy(asc(deliveries.date)),
      db.select().from(issues).where(eq(issues.objectId, objectId)).orderBy(asc(issues.date)),
      db.select().from(tiers).where(eq(tiers.objectId, objectId)).orderBy(asc(tiers.sortOrder)),
      db.select().from(closings).where(eq(closings.objectId, objectId)).orderBy(asc(closings.period)),
      db.select({ id: organizations.id, name: organizations.name }).from(organizations),
    ]);

  const overrunLines = buildOverrun(report);
  const overrunOf = overrunByMaterial(overrunLines);
  const structureById = new Map(structureRows.map((s) => [s.id, s]));
  const materialById = new Map(materialRows.map((m) => [m.id, m]));
  const supplierName = new Map(organizationRows.map((o) => [o.id, o.name]));

  const wb = new ExcelJS.Workbook();
  wb.creator = 'СтройКонтроль';
  wb.created = report.generatedAt;

  // ── Остатки ──────────────────────────────────────────────────────────────
  const balance = wb.addWorksheet('Остатки');
  styleHeader(
    balance.addRow([
      'Материал', 'Ед.', 'Смета (лимит)', 'Смета по ресурсной', 'Проект', 'База', 'Редакция', 'Приход', 'Списано',
      'Склад', 'Не подтверждено', 'К норм', 'Перерасход (приход − проект × К)', 'Перерасход, ₽', 'Оценка',
      'Примечание',
    ]),
  );
  for (const c of report.totals) {
    const o = overrunOf.get(c.material.id);
    balance.addRow([
      c.material.name,
      c.material.unit,
      c.estimatePurchase,
      c.estimateOriginal,
      c.projectPurchase,
      c.base?.source === 'project' ? 'проект' : c.base?.source === 'contract' ? 'договор' : c.base?.source === 'estimate' ? 'смета' : null,
      c.base?.revision ?? null,
      c.balance.incoming,
      c.balance.consumed,
      c.balance.stock,
      c.balance.unconfirmed,
      c.k,
      o ? o.overrun : null,
      o ? o.cost : null,
      o?.verdict ?? null,
      c.superseded ? 'лимит переехал в другой класс по действующему ДС' : null,
    ]);
  }
  autoWidth(balance, [30, 6, 14, 18, 12, 10, 12, 12, 12, 12, 16, 8, 18, 16, 12, 46]);
  balance.views = [{ state: 'frozen', ySplit: 1 }];

  // ── Конструктивы ─────────────────────────────────────────────────────────
  const byStructure = wb.addWorksheet('Конструктивы');
  styleHeader(
    byStructure.addRow([
      'Код', 'Конструктив', 'Отметка', 'Материал', 'База', 'Редакция', 'Проект × К',
      'Смета', 'Приход', 'Списано',
    ]),
  );
  for (const s of report.structures) {
    const r = report.byStructure.get(s.id)!;
    for (const c of r.cells) {
      if (c.material.kind !== 'concrete' && !c.material.isAggregate) continue;
      byStructure.addRow([
        s.code,
        `${'    '.repeat(s.depth)}${s.name}`,
        s.level,
        c.material.name,
        c.base?.source ?? null,
        c.base?.revision ?? null,
        c.basePurchase,
        c.estimatePurchase,
        c.balance.incoming,
        c.balance.consumed,
      ]);
    }
  }
  autoWidth(byStructure, [14, 42, 10, 26, 10, 12, 12, 12, 12, 12]);
  byStructure.views = [{ state: 'frozen', ySplit: 1 }];

  // ── Перерасход ───────────────────────────────────────────────────────────
  const overrunSheet = wb.addWorksheet('Перерасход');
  styleHeader(
    overrunSheet.addRow([
      'Этаж', 'Конструктив', 'Материал', 'Ед.', 'Проект', 'К норм', 'Проект × К', 'Приход',
      'К факт', 'Приход − проект × К', 'Перерасход, ₽', 'Оценка',
    ]),
  );
  for (const l of overrunLines) {
    overrunSheet.addRow([
      l.tier.name,
      l.structure ? l.structure.name : 'этаж целиком',
      l.material.name,
      l.material.unit,
      l.project,
      l.k,
      l.projectWithK,
      l.incoming,
      l.kActual,
      l.overrun,
      l.overrun > 0 ? l.cost : null,
      l.verdict,
    ]);
  }
  autoWidth(overrunSheet, [34, 34, 26, 6, 10, 8, 12, 10, 8, 16, 14, 12]);
  overrunSheet.views = [{ state: 'frozen', ySplit: 1 }];

  // ── Журнал заливок ───────────────────────────────────────────────────────
  const poursSheet = wb.addWorksheet('Журнал заливок');
  styleHeader(
    poursSheet.addRow([
      'Захватка', 'Конструктив', 'Дата', 'Класс бетона', 'Проектный объём, м³',
      'Норма, м³', 'Принято по ТТН, м³', 'Списано по КС-6а, м³', 'К факт', 'Отклонение, м³',
      'Статус', 'Источник',
    ]),
  );
  const ttnByPour = new Map<number, number>();
  for (const d of deliveryRows) {
    if (d.pourId == null) continue;
    ttnByPour.set(d.pourId, (ttnByPour.get(d.pourId) ?? 0) + n(d.quantity));
  }
  const actedByPour = new Map<number, number>();
  for (const i of issueRows) {
    if (i.pourId == null) continue;
    if (materialById.get(i.materialId)?.kind !== 'concrete') continue;
    actedByPour.set(i.pourId, (actedByPour.get(i.pourId) ?? 0) + n(i.quantity));
  }
  for (const p of pourRows) {
    const design = n(p.designVolumeM3);
    const ttn = ttnByPour.get(p.id) ?? 0;
    const acted = actedByPour.get(p.id) ?? 0;
    const fact = ttn + acted;
    poursSheet.addRow([
      p.label,
      structureById.get(p.structureId)?.name ?? null,
      p.pouredAt,
      materialById.get(p.concreteMaterialId)?.concreteClass ?? null,
      design,
      design * 1.05,
      ttn,
      acted,
      design > 0 ? fact / design : null,
      fact > 0 ? fact - design * 1.05 : null,
      p.status,
      p.note === 'ks6a' ? 'импорт КС-6а' : 'ручной ввод',
    ]);
  }
  autoWidth(poursSheet, [26, 40, 12, 12, 18, 12, 18, 20, 9, 15, 14, 16]);
  poursSheet.views = [{ state: 'frozen', ySplit: 1 }];

  // ── Ярусы — тот же разрез, что лист «приходы» ───────────────────────────
  const tierSheet = wb.addWorksheet('Этажи');
  styleHeader(
    tierSheet.addRow([
      'Этаж / конструктив', 'Позиция', 'Ед.', 'Проект', 'Выпуск КЖ', 'Проект × К', 'Приход',
      'Приход − норма', 'Запроцентовано', 'Не запроцентовано',
    ]),
  );
  const headline = (m: { kind: string; isAggregate: boolean }) => m.kind === 'concrete' || m.isAggregate;
  for (const t of report.byTier) {
    const groups = [
      { label: t.tier.name, rows: t.rows, bold: true },
      ...t.blocks.map((b) => ({ label: `   ${b.structure.name}`, rows: b.rows, bold: false })),
    ];
    for (const g of groups) {
      for (const r of g.rows.filter((x) => headline(x.material))) {
        const row = tierSheet.addRow([
          g.label,
          r.material.name,
          r.material.unit,
          r.project,
          r.projectRevision,
          r.projectWithK,
          r.incoming,
          r.projectWithK != null ? r.incoming - r.projectWithK : null,
          r.closed,
          r.incoming - r.closed,
        ]);
        if (g.bold) row.font = { bold: true };
      }
    }
  }
  [4, 6, 7, 8, 9, 10].forEach((c) => (tierSheet.getColumn(c).numFmt = '#,##0.00'));
  autoWidth(tierSheet, [44, 26, 6, 12, 22, 12, 12, 14, 15, 17]);
  tierSheet.views = [{ state: 'frozen', ySplit: 1 }];

  // ── Процентовка ──────────────────────────────────────────────────────────
  const cls = wb.addWorksheet('Процентовка');
  styleHeader(
    cls.addRow(['Месяц', 'Конструктив', 'Материал', 'Закрыто', 'Ед.', 'Объём конструктива', 'Документ', 'Источник']),
  );
  for (const c of closingRows) {
    const m = materialById.get(c.materialId);
    cls.addRow([
      c.period,
      structureById.get(c.structureId)?.name ?? null,
      m?.name ?? null,
      n(c.quantity),
      m?.unit ?? null,
      c.designQuantity != null ? n(c.designQuantity) : null,
      c.document ?? c.revision,
      c.source === 'ks6a' ? 'импорт КС-6а' : 'ручной ввод',
    ]);
  }
  autoWidth(cls, [12, 44, 26, 12, 6, 18, 24, 16]);
  cls.views = [{ state: 'frozen', ySplit: 1 }];

  // ── Приходы и списания ───────────────────────────────────────────────────
  const del = wb.addWorksheet('Приходы');
  styleHeader(
    del.addRow(['Дата', 'Материал', 'Количество', 'Ед.', 'ТТН', 'Поставщик', 'Конструктив', 'Оси / примечание', 'Источник']),
  );
  const pourById = new Map(pourRows.map((p) => [p.id, p]));
  const tierById = new Map(tierRows.map((t) => [t.id, t]));
  for (const d of deliveryRows) {
    const m = materialById.get(d.materialId);
    del.addRow([
      d.date,
      m?.name ?? null,
      n(d.quantity),
      m?.unit ?? null,
      d.ttnNumber,
      d.supplierId != null ? (supplierName.get(d.supplierId) ?? null) : null,
      d.structureId != null
        ? (structureById.get(d.structureId)?.name ?? null)
        : d.pourId != null
          ? (pourById.get(d.pourId)?.label ?? null)
          : d.tierId != null
            ? `${tierById.get(d.tierId)?.name ?? ''}, без разбивки`
            : m?.kind === 'concrete'
              ? 'не разнесён'
              : 'на склад',
      d.source === 'prihody' ? null : d.note,
      d.source === 'prihody' ? 'импорт' : 'ручной ввод',
    ]);
  }
  autoWidth(del, [12, 30, 13, 6, 16, 20, 30, 24, 14]);
  del.views = [{ state: 'frozen', ySplit: 1 }];

  const iss = wb.addWorksheet('Списания');
  styleHeader(
    iss.addRow(['Дата', 'Материал', 'Количество', 'Ед.', 'Конструктив', 'Захватка', 'Документ', 'Источник']),
  );
  for (const i of issueRows) {
    const m = materialById.get(i.materialId);
    iss.addRow([
      i.date,
      m?.name ?? null,
      n(i.quantity),
      m?.unit ?? null,
      structureById.get(i.structureId)?.name ?? null,
      i.pourId != null ? (pourById.get(i.pourId)?.label ?? null) : null,
      i.document,
      i.source === 'ks6a' ? 'по процентовке КС-6а' : 'ручной ввод',
    ]);
  }
  autoWidth(iss, [12, 30, 13, 6, 40, 26, 24, 16]);
  iss.views = [{ state: 'frozen', ySplit: 1 }];

  // ── Приходы в прежнем виде: материал × даты ──────────────────────────────
  const matrix = wb.addWorksheet('Приходы (как было)');
  const dates = [...new Set(deliveryRows.map((d) => d.date))].sort();
  styleHeader(
    matrix.addRow([
      'Наименование', 'Кол-во по смете', 'Кол-во по проекту', 'Приход', 'Списано',
      'Склад', 'Остаток лимита', ...dates,
    ]),
  );
  for (const c of report.totals) {
    const daily = new Map<string, number>();
    for (const d of deliveryRows) {
      if (d.materialId !== c.material.id) continue;
      daily.set(d.date, (daily.get(d.date) ?? 0) + n(d.quantity));
    }
    // У агрегатной позиции арматуры своих приходов нет — они лежат на SKU.
    if (c.material.isAggregate) {
      for (const d of deliveryRows) {
        const m = materialById.get(d.materialId);
        if (m?.aggregateId !== c.material.id) continue;
        daily.set(d.date, (daily.get(d.date) ?? 0) + n(d.quantity));
      }
    }
    matrix.addRow([
      c.material.name,
      c.estimatePurchase,
      c.projectPurchase,
      c.balance.incoming,
      c.balance.consumed,
      c.balance.stock,
      c.estimatePurchase != null ? c.estimatePurchase - c.balance.incoming : null,
      ...dates.map((d) => daily.get(d) ?? null),
    ]);
  }
  autoWidth(matrix, [30, 16, 18, 12, 12, 12, 16]);
  matrix.views = [{ state: 'frozen', xSplit: 1, ySplit: 1 }];

  // ── Методика ─────────────────────────────────────────────────────────────
  const method = wb.addWorksheet('Методика');
  method.getColumn(1).width = 34;
  method.getColumn(2).width = 110;
  const lines: [string, string][] = [
    ['Коэффициент бетона', 'К = 1,05. Отношение объёма закупки к конструктивному по ресурсной смете: плита 1736/(1580+73), колонны 854,4/813,75, перекрытия 5067/4826. Подтверждается фактом августа: колонны 25,41/24,2.'],
    ['Коэффициент арматуры', 'К = 1,10. Указан в ресурсной прямым текстом: «Стоимость арматуры (Красх = 1,1)». Покрывает перепуск стыков, подрезку и отходы раскроя.'],
    ['База сравнения', 'Самая точная из доступных: рабочая документация (КЖ) → действующий ДС → смета. Где КЖ не выпущен, база оценочная и помечена в интерфейсе.'],
    ['Списание бетона', 'Бетон не складируется: списание — это привязка ТТН к захватке. Историю до пилота дают закрытые объёмы КС-6а; запись за месяц не создаётся там, где уже есть привязанные ТТН.'],
    ['Списание арматуры', 'Приход по диаметрам вводится сразу на конструктив — это и есть списание. Оси — в примечании прихода.'],
    ['Перерасход', 'Как в листе «приходы»: привезено по ТТН минус проект × К — по каждому блоку, куда разносился приход (на КЖ0 и 1-м этаже — по этажу целиком). Проект — последний выпуск КЖ (КЖ1 изм. 8). Арматура — по диаметрам. Сумма по материалу — только блоки с перерасходом: экономия на одном блоке не гасит перерасход на другом. Рост ДС к смете перерасходом не считается.'],
    ['К факт', 'Приход по ТТН, делённый на проект блока.'],
    ['Перерасход в рублях', 'Считается по себестоимости из ресурсной (бетон В25 7508, В30 7823 ₽/м³; арматура 54 000 ₽/т) — это реальная потеря подрядчика, а не договорная цена.'],
    ['Не подтверждено', 'Приход минус списание минус склад. У бетона это поставки, не привязанные ни к одной конструкции; у арматуры всегда ноль, потому что непривязанное лежит на складе.'],
    ['Смена класса бетона', 'Плита ЛПК проходила как В25 до ДС3 и как В30 начиная с ДС3. Сметный лимит такого конструктива переезжает в новый класс: «Смета (лимит)» по В30 равна 9397,4 м³ (7661,4 по ресурсной плюс 1736 переехавших), по В25 — 384,7 м³. Колонка «Смета по ресурсной» сохраняет исходные 7661,4 и 2120,7 для сверки; сумма по всем классам в обоих разрезах одна и та же — 10 125,3 м³.'],
  ];
  styleHeader(method.addRow(['Показатель', 'Как считается']));
  for (const [k, v] of lines) {
    const row = method.addRow([k, v]);
    row.alignment = { vertical: 'top', wrapText: true };
  }

  return wb;
}
