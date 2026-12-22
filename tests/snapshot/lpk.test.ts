/**
 * Эталон расчётов на рабочих данных ЛПК.
 *
 * В отличие от tests/integration (там данные из import:all), здесь берётся
 * обезличенный снимок рабочей базы — с ручными разнесениями приходов,
 * правками этажей и всем, что вносилось после перехода на систему. Снимок
 * разворачивается в отдельную базу, к нему применяются миграции до текущей
 * головы, и отчёт сверяется с tests/fixtures/lpk-snapshot.digest.json.
 *
 * Главная цель — переделка ядра (мультиобъектность, дерево узлов): миграции
 * меняют схему и id, а цифры по кодам должны остаться теми же. Если отчёт
 * меняется намеренно — пересчитать эталон: npx vitest run tests/snapshot -u
 * и проверить diff глазами. Новый снимок прода: scripts/snapshot-fixture.sh.
 *
 * Без DATABASE_URL (нужен любой Postgres, база создаётся рядом) тест пропускается.
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import postgres from 'postgres';
import { reportDigest } from '@/lib/digest';

// Страницы рендерятся без сервера Next: вошёл администратор, объект выбран в шапке.
const request = vi.hoisted(() => ({ object: 'lpk' }));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (key: string) => (key === 'stroycontrol_object' ? { value: request.object } : undefined),
    set: (_key: string, value: string) => void (request.object = value),
  }),
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('@/lib/auth', () => {
  const user = { id: 1, name: 'Тест', roleName: 'Администратор', home: '/control', view: [], write: [] };
  const allow = async () => user;
  return { currentUser: allow, requireUser: allow, requirePage: allow, requireWrite: allow, canView: () => true, canWrite: () => true };
});

if (existsSync('.env')) process.loadEnvFile('.env');

const FIXTURE = 'tests/fixtures/lpk-snapshot.sql';
const hasDb = Boolean(process.env.DATABASE_URL);

function dbUrl(base: string, name: string) {
  const u = new URL(base);
  u.pathname = `/${name}`;
  return u.toString();
}

async function admin<T>(base: string, fn: (sql: postgres.Sql) => Promise<T>) {
  const sql = postgres(dbUrl(base, 'postgres'), { max: 1, onnotice: () => {} });
  try {
    return await fn(sql);
  } finally {
    await sql.end();
  }
}

describe.skipIf(!hasDb)('эталон на снимке ЛПК', () => {
  const base = process.env.DATABASE_URL!;
  const name = `${new URL(base || 'postgres://x/stroycontrol').pathname.slice(1)}_snapshot`;
  let digest: ReturnType<typeof reportDigest>;
  let sql: (typeof import('@/db'))['sql'];
  let buildReport: (typeof import('@/lib/report'))['buildReport'];
  let lpk: number;

  beforeAll(async () => {
    await admin(base, async (a) => {
      await a.unsafe(`drop database if exists "${name}"`);
      await a.unsafe(`create database "${name}"`);
    });
    const url = dbUrl(base, name);

    const load = postgres(url, { max: 1, onnotice: () => {} });
    try {
      await load.unsafe(readFileSync(FIXTURE, 'utf8')).simple();
    } finally {
      await load.end();
    }

    execFileSync('npx', ['tsx', 'scripts/migrate.ts'], {
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    });

    // @/db читает DATABASE_URL при загрузке модуля.
    process.env.DATABASE_URL = url;
    const db = await import('@/db');
    sql = db.sql;
    ({ buildReport } = await import('@/lib/report'));
    [{ id: lpk }] = await sql`select id from objects where code = 'lpk'`;
    digest = reportDigest(await buildReport(lpk));
  }, 180_000);

  afterAll(async () => {
    await sql?.end().catch(() => {});
    if (hasDb) await admin(base, (a) => a.unsafe(`drop database if exists "${name}"`)).catch(() => {});
  });

  it('отчёт совпадает с эталоном', async () => {
    await expect(JSON.stringify(digest, null, 1) + '\n').toMatchFileSnapshot('../fixtures/lpk-snapshot.digest.json');
  });

  it('миграция завела договор с соглашениями и дерево узлов', async () => {
    const contracts = await sql`
      select c.kind, c.number, p.number as parent from contracts c left join contracts p on p.id = c.parent_id
      where c.object_id = ${lpk} order by c.effective_from nulls first`;
    expect(contracts.map((c) => [c.kind, c.number, c.parent])).toEqual([
      ['main', '05/02-06/2026', null],
      ['amendment', 'ДС2', '05/02-06/2026'],
      ['amendment', 'ДС3', '05/02-06/2026'],
      ['amendment', 'ДС5', '05/02-06/2026'],
    ]);

    const [lost] = await sql`
      select (select count(*)::int from tiers where node_id is null) as tiers,
             (select count(*)::int from structures where tier_id is not null and node_id is null) as structures`;
    expect(lost).toEqual({ tiers: 0, structures: 0 });

    // Поддерево этажа одним условием по path — ровно конструктивы этого этажа.
    const [floor] = await sql`select t.id, n.path from tiers t join structure_nodes n on n.id = t.node_id where t.code = 'T2'`;
    const inTree = await sql`select code from structure_nodes where path like ${floor.path + '_%'} order by code`;
    const inTier = await sql`select code from structures where tier_id = ${floor.id} order by code`;
    expect(inTree.length).toBeGreaterThan(0);
    expect(inTree.map((r) => r.code)).toEqual(inTier.map((r) => r.code));
  });

  it('повторная сборка узлов из справочников даёт то же дерево, что миграция', async () => {
    const tree = () => sql`select id, parent_id, type, code, name, kind, level_from, level_to, path, sort_order
      from structure_nodes where object_id = ${lpk} order by id`;
    const before = [...(await tree())];
    const { syncNodes } = await import('@/lib/nodes');
    expect(await syncNodes(lpk)).toBe(before.length);
    expect([...(await tree())]).toEqual(before);
  });

  it('миграция перенесла правила КС-6а из mapping.json', async () => {
    const { ks6aLinesOf, loadMapping } = await import('../../scripts/import/lib');
    const rows = await sql`select s.code as structure, l.role, l.code, l.marker, m.code as material, l.revisions
      from ks6a_lines l join structures s on s.id = l.structure_id left join materials m on m.id = l.material_id
      where l.object_id = ${lpk} order by l.sort_order`;
    expect([...rows]).toEqual(ks6aLinesOf(loadMapping()));
  });

  describe('правка дерева', () => {
    let tree: typeof import('@/lib/tree');
    let user: number;
    const element = { levelFrom: null, levelTo: null, kind: 'columns', stage: null, contractLineId: null };
    const state = async () => ({
      tiers: [...(await sql`select * from tiers where object_id = ${lpk} order by id`)],
      structures: [...(await sql`select * from structures where object_id = ${lpk} order by id`)],
      nodes: [...(await sql`select * from structure_nodes where object_id = ${lpk} order by id`)],
    });
    const nodeId = async (code: string): Promise<number> =>
      (await sql`select id from structure_nodes where object_id = ${lpk} and code = ${code}`)[0].id;

    beforeAll(async () => {
      tree = await import('@/lib/tree');
      [{ id: user }] = await sql`select id from users order by id limit 1`;
    });

    it('перенос узлов в справочники на данных ЛПК ничего не меняет', async () => {
      const before = await state();
      const { db } = await import('@/db');
      await db.transaction((tx) => tree.projectNodes(tx, lpk));
      expect(await state()).toEqual(before);
    });

    it('новый этаж с конструктивом виден в отчёте, после удаления всё как было', async () => {
      const before = await state();
      const [line] = await sql`select id from structures where object_id = ${lpk} and code = '3.2-columns'`;
      const floor = await tree.addNode(lpk, user, {
        ...element, parentId: await nodeId('ЛПК'), type: 'floor', name: 'Техэтаж', stage: 'КЖ2', levelFrom: '+50,000',
      });
      const zone = await tree.addNode(lpk, user, { ...element, parentId: floor, type: 'zone', name: 'З-1' });
      const columns = await tree.addNode(lpk, user, {
        ...element, parentId: zone, type: 'element', name: 'Колонны техэтажа', contractLineId: line.id,
      });

      const report = await buildReport(lpk);
      const tier = report.byTier.at(-1)!;
      expect(tier.tier).toMatchObject({ name: 'Техэтаж', stage: 'КЖ2', levelFrom: '+50,000' });
      expect(tier.blocks.map((b) => [b.structure.name, b.structure.parentId])).toEqual([['Колонны техэтажа', line.id]]);
      const { totals, overrun, summary } = reportDigest(report);
      expect({ totals, overrun, summary }).toEqual({ totals: digest.totals, overrun: digest.overrun, summary: digest.summary });

      await tree.updateNode(lpk, user, columns, { name: 'Пилоны', levelFrom: '+50,000', levelTo: null, kind: 'wall' });
      expect(await sql`select name, level, kind from structures where node_id = ${columns}`).toMatchObject([
        { name: 'Пилоны', level: '+50,000', kind: 'wall' },
      ]);
      const t8 = await nodeId('T8');
      await tree.moveNode(lpk, user, columns, t8);
      expect(await sql`select t.code from structures s join tiers t on t.id = s.tier_id where s.node_id = ${columns}`).toMatchObject([{ code: 'T8' }]);

      await expect(tree.deleteNode(lpk, user, floor)).rejects.toThrow('вложенные');
      for (const id of [columns, zone, floor]) await tree.deleteNode(lpk, user, id);
      expect(await state()).toEqual(before);
    });

    it('порядок этажей меняется вместе с узлами', async () => {
      const before = await state();
      const t2 = await nodeId('T2');
      const order = async () => (await sql`select code from tiers where object_id = ${lpk} order by sort_order`).map((t) => t.code);
      await tree.shiftNode(lpk, user, t2, 'up');
      expect((await order()).slice(0, 3)).toEqual(['KJ0', 'T2', 'T1']);
      await tree.shiftNode(lpk, user, t2, 'down');
      expect(await state()).toEqual(before);
    });

    it('узлы с учётом не удалить и не увести на другой этаж', async () => {
      const before = await state();
      const slab = await nodeId('3.1-slab');
      const other = await nodeId('T3');
      await expect(tree.deleteNode(lpk, user, slab)).rejects.toBeInstanceOf(tree.TreeError);
      await expect(tree.moveNode(lpk, user, slab, other)).rejects.toThrow('уже есть приход или выполнение');
      await expect(tree.moveNode(lpk, user, other, slab)).rejects.toThrow('нельзя вложить');
      const building = await nodeId('ЛПК');
      await expect(tree.addNode(lpk, user, { ...element, parentId: building, type: 'element', name: 'x' })).rejects.toThrow('только');
      expect(await state()).toEqual(before);
    });

    it('при нескольких корпусах этаж называется вместе с корпусом', async () => {
      const [{ id: object }] = await sql`insert into objects (code, name, short_name) values ('dva', 'Два корпуса', 'ДК') returning id`;
      const add = (parentId: number | null, type: 'building' | 'floor' | 'element', name: string) =>
        tree.addNode(object, user, { ...element, parentId, type, name });
      for (const b of ['Корпус А', 'Корпус Б']) await add(await add(await add(null, 'building', b), 'floor', 'Этаж 1'), 'element', 'Колонны');
      const report = await buildReport(object);
      expect(report.tiers.map((t) => t.name)).toEqual(['Корпус А · Этаж 1', 'Корпус Б · Этаж 1']);
      expect(report.structures.map((s) => s.name)).toEqual(['Два корпуса', 'Колонны', 'Колонны']);
      await expect(tree.moveNode(object, user, (await sql`select id from structure_nodes where object_id = ${object} limit 1`)[0].id, await nodeId('T1'))).rejects.toThrow('не найден');
    });
  });

  it('справочники: новые записи не двигают цифры ЛПК, скрытые пропадают из форм', async () => {
    const c = await import('@/actions/catalog');
    const { createDelivery } = await import('@/actions/records');
    const { default: Deliveries } = await import('@/app/(app)/deliveries/page');
    const { default: Catalog } = await import('@/app/(app)/catalog/page');
    const { renderToStaticMarkup } = await import('react-dom/server');
    // Сам список материалов в эталоне есть — он вырастет, а цифры нет.
    const withoutMaterials = async () => ({ ...reportDigest(await buildReport(lpk)), materials: null });
    const form = (v: Record<string, string>) => {
      const f = new FormData();
      for (const [k, x] of Object.entries(v)) f.set(k, x);
      return f;
    };
    expect(await c.createMaterial({}, form({ kind: 'concrete', concreteClass: 'В35', externalCode: '00-35' }))).toEqual({ ok: 'Добавлено: Бетон В35' });
    expect(await c.createMaterial({}, form({ kind: 'concrete', concreteClass: 'В25' }))).toEqual({ error: 'Материал «Бетон В25» уже есть' });
    expect(await c.createMaterial({}, form({ kind: 'rebar', rebarDiameter: '6', rebarClass: 'А240', externalCode: '00-35' }))).toEqual({ error: 'Код 1С «00-35» уже есть: Бетон В35' });
    expect((await c.createMaterial({}, form({ kind: 'rebar', rebarDiameter: '40', rebarClass: 'А500' }))).ok).toBeTruthy();
    expect((await c.createMaterial({}, form({ kind: 'other', name: 'Мембрана', unit: 'м2' }))).ok).toBeTruthy();
    expect(await c.createMaterial({}, form({ kind: 'other', name: 'Клей', unit: 'вёдра' }))).toEqual({ error: 'Выберите единицу измерения' });
    expect((await c.createOrganization({}, form({ name: 'Бетонный завод', inn: '7707083893' }))).ok).toBeTruthy();
    expect((await c.createOrganization({}, form({ name: 'Другой', inn: '7707083894' }))).error).toMatch('ИНН');
    expect((await c.createWorkType({}, form({ name: 'Кладка', unit: 'м3' }))).ok).toBeTruthy();
    expect((await c.createUnit({}, form({ code: 'М3', name: 'куб' }))).error).toMatch('уже есть');
    expect(await withoutMaterials()).toEqual({ ...digest, materials: null });

    // Приход прочего материала с поставщиком: виден в списке, перерасход не меняет.
    const [mat] = await sql`select id from materials where name = 'Мембрана'`;
    const [org] = await sql`select id from organizations where inn = '7707083893'`;
    const [slab] = await sql`select id from structures where object_id = ${lpk} and code = '3.1-slab'`;
    const delivery = { date: '2026-12-22', materialId: String(mat.id), quantity: '120,5', target: `s:${slab.id}` };
    expect(await createDelivery({}, form({ ...delivery, supplierId: '99999' }))).toEqual({ error: 'Поставщик не найден в справочнике' });
    expect((await createDelivery({}, form({ ...delivery, supplierId: String(org.id) }))).ok).toMatch('120.5 м2');
    const { overrun, summary } = reportDigest(await buildReport(lpk));
    expect({ overrun, summary }).toEqual({ overrun: digest.overrun, summary: digest.summary });

    const page = async () => renderToStaticMarkup(await Deliveries());
    expect(await page()).toMatch(/<td>Мембрана<\/td><td>120,50?<\/td><td>м2<\/td><td>—<\/td><td>Бетонный завод<\/td>/);
    const option = '>Мембрана</option>';
    expect(await page()).toContain(option);
    expect(await c.editMaterial({}, form({ id: String(mat.id), name: 'Мембрана' }))).toEqual({ ok: 'Сохранено' });
    expect(await page()).not.toContain(option);
    for (const tab of ['materials', 'organizations', 'works', 'units']) {
      const html = renderToStaticMarkup(await Catalog({ searchParams: Promise.resolve({ tab, id: String(mat.id) }) }));
      expect(html).toContain({ materials: 'Мембрана (скрыт)', organizations: '7707083893', works: 'Кладка', units: '113' }[tab]!.split(' ')[0]);
    }
    await sql`delete from deliveries where material_id = ${mat.id}`;
    await sql`delete from materials where code in ('CONCRETE_B35', 'REBAR_40_A500') or kind = 'other'`;
    expect(reportDigest(await buildReport(lpk))).toEqual(digest);
  }, 30_000);

  it('объект из формы пустой, и на нём открываются все страницы', async () => {
    const { createObject } = await import('@/actions/objects');
    const form = new FormData();
    for (const [k, v] of [['shortName', 'Плазма 2'], ['name', ''], ['address', '']]) form.set(k, v);
    await expect(createObject({}, form)).rejects.toThrow('NEXT_REDIRECT');
    expect(request.object).toBe('plazma-2');
    expect(await createObject({}, form)).toEqual({ error: 'Объект «Плазма 2» уже есть' });

    const { renderToStaticMarkup } = await import('react-dom/server');
    const root = resolve('src/app/(app)');
    const pages = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('page.tsx'));
    const rendered: string[] = [];
    for (const path of pages) {
      if (/users|account|issues|catalog/.test(path)) continue; // не про объект
      const html = renderToStaticMarkup(await (await import(/* @vite-ignore */ join(root, path))).default({ searchParams: Promise.resolve({}) }));
      expect(html, path).not.toMatch(/NaN|Infinity|undefined/);
      if (!path.startsWith('objects')) expect(html, path).not.toContain('Плита перекрытия на отм.');
      rendered.push(path);
    }
    expect(rendered).toHaveLength(12);

    const { buildWorkbook } = await import('@/lib/export');
    const [{ id }] = await sql`select id from objects where code = 'plazma-2'`;
    expect((await (await buildWorkbook(id)).xlsx.writeBuffer()).byteLength).toBeGreaterThan(1000);
    request.object = 'lpk';
  }, 30_000);

  describe('второй объект в той же базе', () => {
    let other: number;
    let otherSlab: number;
    let concrete: number;

    beforeAll(async () => {
      // Коды нарочно совпадают с ЛПК: '3.1-slab' и 'T1' есть на каждой стройке.
      [{ id: other }] = await sql`insert into objects (code, name, short_name) values ('sklad', 'Склад', 'Склад') returning id`;
      [{ id: concrete }] = await sql`select id from materials where code = 'CONCRETE_B25' or concrete_class = 'В25' limit 1`;
      const [{ id: tier }] = await sql`
        insert into tiers (object_id, code, name, stage) values (${other}, 'T1', 'Этаж 1', 'КЖ1') returning id`;
      const [{ id: root }] = await sql`
        insert into structures (object_id, code, name, kind) values (${other}, 'ЛПК', 'Склад', 'object') returning id`;
      [{ id: otherSlab }] = await sql`
        insert into structures (object_id, parent_id, code, name, kind, tier_id)
        values (${other}, ${root}, '3.1-slab', 'Плита склада', 'slab', ${tier}) returning id`;
      await sql`insert into baselines (object_id, structure_id, material_id, source, revision, design_quantity, effective_from)
        values (${other}, ${otherSlab}, ${concrete}, 'project', 'КЖ', 100, '2027-01-01'),
               (${other}, ${otherSlab}, ${concrete}, 'contract', 'ДС9', 100, '2027-01-01')`;
      await sql`insert into prices (object_id, material_id, layer, value, revision) values (${other}, ${concrete}, 'cost', 1, 'ресурсная')`;
      await sql`insert into deliveries (object_id, date, material_id, quantity, structure_id, tier_id)
        values (${other}, '2027-01-02', ${concrete}, 7, ${otherSlab}, ${tier}), (${other}, '2027-01-03', ${concrete}, 3, null, null)`;
      await sql`insert into closings (object_id, period, structure_id, material_id, quantity, design_quantity)
        values (${other}, '2027-01-31', ${otherSlab}, ${concrete}, 5, 5)`;
    });

    it('не меняет ни одной цифры ЛПК', async () => {
      expect(reportDigest(await buildReport(lpk))).toEqual(digest);
    });

    it('считается только по своим данным', async () => {
      const report = await buildReport(other);
      expect(report.structures.map((s) => s.name)).toEqual(['Склад', 'Плита склада']);
      expect(report.totals.map((c) => [c.material.id, c.baseDesign, c.balance.incoming, c.closed, c.unitCost])).toEqual([
        [concrete, 100, 10, 5, 1],
      ]);
    });

    it('база не принимает ссылку на конструктив, этаж или узел чужого объекта', async () => {
      const [lpkSlab] = await sql`select id, tier_id, node_id from structures where object_id = ${lpk} and code = '3.1-slab'`;
      const rejected = (q: Promise<unknown>) => expect(q).rejects.toMatchObject({ code: '23503' });
      await rejected(sql`insert into deliveries (object_id, date, material_id, quantity, structure_id)
        values (${other}, '2027-01-02', ${concrete}, 1, ${lpkSlab.id})`.execute());
      await rejected(sql`insert into deliveries (object_id, date, material_id, quantity, tier_id)
        values (${other}, '2027-01-02', ${concrete}, 1, ${lpkSlab.tier_id})`.execute());
      await rejected(sql`update structures set node_id = ${lpkSlab.node_id} where id = ${otherSlab}`.execute());
      await rejected(sql`insert into structure_nodes (object_id, parent_id, type, code, name)
        values (${other}, ${lpkSlab.node_id}, 'zone', 'z', 'z')`.execute());
      await rejected(sql`update structures set object_id = ${other}, code = 'x' where id = ${lpkSlab.id}`.execute());
    });

    it('удаление захватки отвязывает приход, но оставляет его в объекте', async () => {
      const [pour] = await sql`insert into pours (object_id, structure_id, label, poured_at, design_volume_m3, concrete_material_id)
        values (${other}, ${otherSlab}, 'з1', '2027-01-05', 1, ${concrete}) returning id`;
      const [d] = await sql`insert into deliveries (object_id, date, material_id, quantity, pour_id)
        values (${other}, '2027-01-05', ${concrete}, 1, ${pour.id}) returning id`;
      await sql`delete from pours where id = ${pour.id}`;
      expect(await sql`select object_id, pour_id from deliveries where id = ${d.id}`).toMatchObject([
        { object_id: other, pour_id: null },
      ]);
    });

    it('перенос узла двигает path всего поддерева, кольцо запрещено', async () => {
      const add = async (parent: number | null, type: string, code: string): Promise<number> =>
        (await sql`insert into structure_nodes (object_id, parent_id, type, code, name, path)
          values (${other}, ${parent}, ${type}, ${code}, ${code}, 'мусор из запроса') returning id`)[0].id;
      const a = await add(null, 'building', 'А');
      const b = await add(null, 'building', 'Б');
      const floor = await add(a, 'floor', 'А-1');
      const zone = await add(floor, 'zone', 'А-1-1');
      const slab = await add(zone, 'element', 'А-1-1-плита');
      const path = async (id: number) => (await sql`select path from structure_nodes where id = ${id}`)[0].path;

      expect(await path(slab)).toBe(`/${a}/${floor}/${zone}/${slab}/`);
      await sql`update structure_nodes set parent_id = ${b} where id = ${floor}`;
      expect(await path(slab)).toBe(`/${b}/${floor}/${zone}/${slab}/`);
      await expect(sql`update structure_nodes set parent_id = ${zone} where id = ${floor}`.execute()).rejects.toMatchObject({
        code: '23514',
      });
      await expect(sql`update structure_nodes set parent_id = id where id = ${b}`.execute()).rejects.toMatchObject({
        code: '23514',
      });
    });
  });
});
