import Link from 'next/link';
import { asc } from 'drizzle-orm';
import { db } from '@/db';
import { materials, organizations, units, workTypes } from '@/db/schema';
import { canWrite, requirePage } from '@/lib/auth';
import { compareMaterials } from '@/lib/materials';
import { Card, Empty } from '@/components/ui';
import { EditForm, MaterialForm, OrganizationForm, UnitForm, WorkTypeForm, type EditRow } from './forms';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Справочники — СтройКонтроль' };

const TABS = [
  { key: 'materials', label: 'Материалы', add: 'Новый материал', empty: 'Материалов пока нет.' },
  { key: 'organizations', label: 'Контрагенты', add: 'Новый контрагент', empty: 'Контрагентов пока нет.' },
  { key: 'works', label: 'Виды работ', add: 'Новый вид работ', empty: 'Видов работ пока нет.' },
  { key: 'units', label: 'Единицы', add: 'Новая единица', empty: 'Единиц пока нет.' },
] as const;
type Tab = (typeof TABS)[number]['key'];

/** Строка списка: `edit` пуст, если запись не правится. */
interface Row {
  key: string;
  cells: (string | null)[];
  active: boolean;
  edit?: EditRow;
}

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ tab?: string; id?: string }> }) {
  const user = await requirePage('catalog');
  const editable = canWrite(user, 'catalog');
  const params = await searchParams;
  const tab = TABS.find((t) => t.key === params.tab) ?? TABS[0];
  const unitRows = await db.select().from(units).orderBy(asc(units.name));
  const { head, rows } = await load(tab.key, unitRows);
  const selected = rows.find((r) => r.key === params.id && r.edit);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Справочники</h1>
        <p className="mt-1 max-w-4xl text-sm text-slate-600">
          Общие для всех объектов. Скрытая запись пропадает из форм ввода, но остаётся в прежних документах.
        </p>
        <nav className="mt-2 flex gap-1 overflow-x-auto border-b border-slate-200 text-sm">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={`/catalog?tab=${t.key}`}
              aria-current={t.key === tab.key ? 'page' : undefined}
              className={`shrink-0 px-3 py-1.5 ${
                t.key === tab.key
                  ? 'border-b-2 border-slate-900 font-medium text-slate-900'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className={`grid items-start gap-5 ${editable ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]' : ''}`}>
        <div className="order-last min-w-0 lg:order-first">
          <Card
            title={tab.label}
            hint={editable && tab.key !== 'units' ? 'Нажмите на название, чтобы изменить запись или указать код 1С.' : undefined}
          >
            {rows.length === 0 ? (
              <Empty>{tab.empty}</Empty>
            ) : (
              <table className="grid-table text-sm">
                <thead>
                  <tr>
                    {head.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr
                      key={r.key}
                      className={`${r.active ? '' : 'text-slate-400'} ${r === selected ? 'bg-sky-50' : ''}`}
                    >
                      {r.cells.map((c, i) => (
                        <td key={head[i]}>
                          {i === 0 && r.edit && editable ? (
                            <Link
                              href={`/catalog?tab=${tab.key}&id=${r.key}`}
                              scroll={false}
                              className={`underline ${r.active ? 'text-sky-700' : 'text-slate-500'}`}
                            >
                              {c}
                            </Link>
                          ) : (
                            (c ?? '—')
                          )}
                          {i === 0 && !r.active ? ' (скрыт)' : null}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>

        {editable ? (
          <div className="space-y-5 lg:sticky lg:top-4">
            {selected?.edit ? (
              <Card title={selected.edit.name}>
                <EditForm key={selected.key} tab={tab.key} row={selected.edit} />
              </Card>
            ) : null}
            <Card title={tab.add}>
              {tab.key === 'materials' ? <MaterialForm units={unitRows} /> : null}
              {tab.key === 'organizations' ? <OrganizationForm /> : null}
              {tab.key === 'works' ? <WorkTypeForm units={unitRows} /> : null}
              {tab.key === 'units' ? <UnitForm /> : null}
            </Card>
          </div>
        ) : null}
      </div>
    </div>
  );
}

async function load(tab: Tab, unitRows: (typeof units.$inferSelect)[]): Promise<{ head: string[]; rows: Row[] }> {
  if (tab === 'materials') {
    const rows = (await db.select().from(materials)).sort(compareMaterials);
    return {
      head: ['Название', 'Ед.', 'Код 1С'],
      rows: rows.map((m) => ({
        key: String(m.id),
        cells: [m.name, m.unit, m.externalCode],
        active: m.isActive,
        edit: {
          id: m.id,
          name: m.name,
          externalCode: m.externalCode,
          isActive: m.isActive,
          nameLocked: m.kind !== 'other',
          canHide: !m.isAggregate,
        },
      })),
    };
  }
  if (tab === 'organizations') {
    const rows = await db.select().from(organizations).orderBy(asc(organizations.name));
    return {
      head: ['Название', 'ИНН', 'Код 1С', 'Примечание'],
      rows: rows.map((o) => ({
        key: String(o.id),
        cells: [o.name, o.inn, o.externalCode, o.note],
        active: o.isActive,
        edit: { ...o, canHide: true },
      })),
    };
  }
  if (tab === 'works') {
    const rows = await db.select().from(workTypes).orderBy(asc(workTypes.id));
    return {
      head: ['Название', 'Ед.', 'Код 1С'],
      rows: rows.map((w) => ({
        key: String(w.id),
        cells: [w.name, w.unit, w.externalCode],
        active: w.isActive,
        edit: { id: w.id, name: w.name, externalCode: w.externalCode, isActive: w.isActive, canHide: true },
      })),
    };
  }
  return {
    head: ['Обозначение', 'Название', 'Код ОКЕИ'],
    rows: unitRows.map((u) => ({ key: u.code, cells: [u.code, u.name, u.okei], active: true })),
  };
}
