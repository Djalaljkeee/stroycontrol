import Link from 'next/link';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { structures } from '@/db/schema';
import { canWrite, requirePage } from '@/lib/auth';
import { currentObject } from '@/lib/objects';
import { loadTree } from '@/lib/tree';
import { canContain, childTypes, ELEMENT_KINDS, TYPE_LABEL, type NodeType } from '@/lib/tree-rules';
import { reorderNode } from '@/actions/tree';
import { Card, Empty } from '@/components/ui';
import { AddNodeForm, DeleteNodeForm, EditNodeForm, MoveNodeForm } from './forms';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Дерево объекта — СтройКонтроль' };

export default async function ObjectTreePage({ searchParams }: { searchParams: Promise<{ node?: string }> }) {
  const user = await requirePage('structures');
  const object = await currentObject();
  const [nodes, lines, { node: selectedParam }] = await Promise.all([
    loadTree(object.id),
    db
      .select({ id: structures.id, code: structures.code, name: structures.name, kind: structures.kind })
      .from(structures)
      .where(and(eq(structures.objectId, object.id), isNull(structures.tierId)))
      .orderBy(asc(structures.sortOrder)),
    searchParams,
  ]);
  const editable = canWrite(user, 'baselines');
  const byId = new Map(nodes.map((x) => [x.id, x]));
  const selected = byId.get(Number(selectedParam));
  const type = selected?.type as NodeType | undefined;
  const depth = (id: number | null): number => (id == null ? 0 : 1 + depth(byId.get(id)!.parentId));
  const fullName = (id: number): string => {
    const x = byId.get(id)!;
    return x.parentId == null ? x.name : `${fullName(x.parentId)} · ${x.name}`;
  };
  const siblings = selected ? nodes.filter((x) => x.parentId === selected.parentId) : [];
  const position = siblings.findIndex((x) => x.id === selected?.id);
  const children = selected ? nodes.filter((x) => x.parentId === selected.id) : [];
  const moveTargets = selected
    ? nodes.filter((x) => x.id !== selected.parentId && canContain(x.type as NodeType, type!))
    : [];
  const addTypes = childTypes(type ?? null);
  const levels = (x: (typeof nodes)[number]) =>
    x.levelFrom && x.levelTo ? `${x.levelFrom} … ${x.levelTo}` : (x.levelFrom ?? x.levelTo);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Дерево объекта · {object.shortName}</h1>
        <p className="mt-1 max-w-4xl text-sm text-slate-600">
          Из чего состоит объект: корпуса, секции, этажи, захватки и конструктивы. Названия и порядок отсюда
          попадают во все разделы и формы.{' '}
          <Link href="/structures" className="text-sky-700 underline">
            Объёмы по конструктивам →
          </Link>
        </p>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
        <div className="order-last lg:order-first">
          <Card title="Состав" hint={editable ? 'Нажмите на строку, чтобы изменить её или добавить вложенное.' : undefined}>
            {nodes.length === 0 ? (
              <Empty>Дерево пустое — начните с корпуса.</Empty>
            ) : (
              <ul className="text-sm">
                {nodes.map((x) => {
                  const active = x.id === selected?.id;
                  return (
                    <li key={x.id}>
                      <Link
                        href={`/structures/tree?node=${x.id}`}
                        scroll={false}
                        aria-current={active ? 'true' : undefined}
                        style={{ paddingLeft: `${0.5 + depth(x.parentId) * 1.25}rem` }}
                        className={`flex flex-wrap items-baseline gap-x-2 rounded py-1.5 pr-2 ${
                          active ? 'bg-sky-50 text-sky-900' : 'text-slate-800 hover:bg-slate-50'
                        } ${x.type === 'element' ? '' : 'font-medium'}`}
                      >
                        <span>{x.name}</span>
                        {x.type !== 'element' ? (
                          <span className="text-xs font-normal text-slate-500">
                            {TYPE_LABEL[x.type as NodeType].toLowerCase()}
                          </span>
                        ) : null}
                        {levels(x) ? <span className="text-xs font-normal text-slate-500">{levels(x)}</span> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5 lg:sticky lg:top-4">
          {selected ? (
            <Card title={`${TYPE_LABEL[type!]}: ${selected.name}`} hint={`Обозначение ${selected.code}`}>
              {editable ? (
                <div className="space-y-5">
                  <EditNodeForm
                    key={`e${selected.id}`}
                    node={{
                      id: selected.id,
                      type: type!,
                      name: selected.name,
                      levelFrom: selected.levelFrom,
                      levelTo: selected.levelTo,
                      kind: selected.kind,
                    }}
                  />
                  {siblings.length > 1 ? (
                    <form action={reorderNode} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="text-xs text-slate-600">Порядок</span>
                      <input type="hidden" name="id" value={selected.id} />
                      {(['up', 'down'] as const).map((d) => (
                        <button
                          key={d}
                          type="submit"
                          name="direction"
                          value={d}
                          disabled={d === 'up' ? position === 0 : position === siblings.length - 1}
                          className="rounded border border-slate-300 px-2.5 py-1 hover:bg-slate-50 disabled:opacity-40"
                        >
                          {d === 'up' ? '↑ Выше' : '↓ Ниже'}
                        </button>
                      ))}
                    </form>
                  ) : null}
                  {moveTargets.length > 0 ? (
                    <MoveNodeForm
                      key={`m${selected.id}`}
                      id={selected.id}
                      targets={moveTargets.map((x) => ({ id: x.id, label: fullName(x.id) }))}
                    />
                  ) : null}
                  {children.length === 0 ? <DeleteNodeForm key={`d${selected.id}`} id={selected.id} /> : null}
                </div>
              ) : (
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  <dt className="text-slate-500">Отметки</dt>
                  <dd>{levels(selected) ?? '—'}</dd>
                  {selected.kind ? (
                    <>
                      <dt className="text-slate-500">Вид</dt>
                      <dd>{ELEMENT_KINDS.find((k) => k.key === selected.kind)?.label ?? selected.kind}</dd>
                    </>
                  ) : null}
                  <dt className="text-slate-500">Вложено</dt>
                  <dd>{children.length}</dd>
                </dl>
              )}
            </Card>
          ) : null}

          {editable && addTypes.length > 0 ? (
            <Card
              title={selected ? `Добавить в «${selected.name}»` : 'Добавить корпус'}
              hint={selected ? undefined : 'Чтобы добавить этаж или конструктив, сначала выберите корпус или этаж в дереве.'}
            >
              <AddNodeForm
                key={`a${selected?.id ?? 0}`}
                parentId={selected?.id ?? null}
                types={addTypes}
                lines={lines.filter((l) => l.kind !== 'object').map((l) => ({ id: l.id, label: `${l.code} — ${l.name}` }))}
              />
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
