import Link from 'next/link';
import { and, asc, eq, isNull, ne } from 'drizzle-orm';
import { db } from '@/db';
import { ks6aLines, materials, structures } from '@/db/schema';
import { canWrite, requirePage } from '@/lib/auth';
import { loadRevisions } from '@/lib/ks6a-rules';
import { compareMaterials } from '@/lib/materials';
import { currentObject } from '@/lib/objects';
import { deleteKs6aLine } from '@/actions/ks6a-rules';
import { Card, Empty } from '@/components/ui';
import { RuleForm } from './form';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Правила КС-6а — СтройКонтроль' };

export default async function Ks6aRulesPage() {
  const user = await requirePage('closings');
  const object = await currentObject();
  const [lines, structureRows, materialRows, revisions] = await Promise.all([
    db.select().from(ks6aLines).where(eq(ks6aLines.objectId, object.id)).orderBy(asc(ks6aLines.sortOrder), asc(ks6aLines.id)),
    db.select().from(structures).where(eq(structures.objectId, object.id)).orderBy(asc(structures.sortOrder)),
    db.select().from(materials).where(and(isNull(materials.aggregateId), ne(materials.kind, 'other'))),
    loadRevisions(object.id),
  ]);
  const editable = canWrite(user, 'closings');
  const materialName = new Map(materialRows.map((m) => [m.id, m.name]));
  const withLines = structureRows.filter((s) => lines.some((l) => l.structureId === s.id));

  const cell = (structureId: number, role: string) => (
    <ul className="space-y-1">
      {lines
        .filter((l) => l.structureId === structureId && l.role === role)
        .map((l) => (
          <li key={l.id} className="flex flex-wrap items-baseline gap-x-2">
            <span className="tabular-nums">{l.code}</span>
            {l.marker ? <span className="text-xs text-slate-500">в названии «{l.marker}»</span> : null}
            {l.materialId != null ? <span>{materialName.get(l.materialId)}</span> : null}
            <span className="text-xs text-slate-400">{l.revisions?.join(', ') ?? 'все редакции'}</span>
            {editable ? (
              <form action={deleteKs6aLine}>
                <input type="hidden" name="id" value={l.id} />
                <button
                  type="submit"
                  className="text-xs text-slate-400 underline hover:text-red-700"
                  aria-label={`Удалить строку ${l.code}`}
                >
                  удалить
                </button>
              </form>
            ) : null}
          </li>
        ))}
    </ul>
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Правила загрузки КС-6а · {object.shortName}</h1>
        <p className="mt-1 max-w-4xl text-sm text-slate-600">
          Какая строка договора к какому конструктиву относится. Строка работ задаёт выполненный объём, строка
          поставки — закрытое количество бетона или арматуры. Правила действуют на следующие загрузки; уже
          загруженное выполнение не меняется.{' '}
          <Link href="/closings" className="text-sky-700 underline">
            К выполнению →
          </Link>
        </p>
      </div>

      {editable ? (
        <Card
          title="Добавить строку"
          hint="Редакции отмечайте, только если строка есть не во всех ДС или в разных ДС закрывает разный материал. Правило с отмеченной редакцией важнее общего."
        >
          <RuleForm
            structures={structureRows
              .filter((s) => s.kind !== 'object' && s.kind !== 'section')
              .map((s) => ({ id: s.id, label: `${s.code} — ${s.name}` }))}
            materials={materialRows.map((m) => ({ id: m.id, name: m.name }))}
            revisions={revisions.map((r) => r.revision)}
          />
        </Card>
      ) : null}

      <Card title="Действующие правила">
        {withLines.length === 0 ? (
          <Empty>Правил пока нет — без них КС-6а не загрузить.</Empty>
        ) : (
          <table className="grid-table text-sm">
            <thead>
              <tr>
                <th>Конструктив</th>
                <th>Строки работ</th>
                <th>Строки поставки</th>
              </tr>
            </thead>
            <tbody>
              {withLines.map((s) => (
                <tr key={s.id} className="align-top">
                  <td>
                    <span className="text-slate-400">{s.code}</span> {s.name}
                  </td>
                  <td className="text-left">{cell(s.id, 'work')}</td>
                  <td className="text-left">{cell(s.id, 'supply')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
