import { count } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db } from '@/db';
import { deliveries, structureNodes } from '@/db/schema';
import { canView, currentUser } from '@/lib/auth';
import { currentObject, listObjects } from '@/lib/objects';
import { Card } from '@/components/ui';
import { OpenObjectButton } from '@/components/object-switch';
import { CreateObjectForm } from './form';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Объекты — СтройКонтроль' };

const STATUS: Record<string, string> = {
  planned: 'планируется',
  active: 'в работе',
  suspended: 'приостановлен',
  done: 'завершён',
};

export default async function ObjectsPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  const [objects, current, nodeRows, deliveryRows] = await Promise.all([
    listObjects(),
    currentObject(),
    db.select({ id: structureNodes.objectId, n: count() }).from(structureNodes).groupBy(structureNodes.objectId),
    db.select({ id: deliveries.objectId, n: count() }).from(deliveries).groupBy(deliveries.objectId),
  ]);
  const nodes = new Map(nodeRows.map((r) => [r.id, r.n]));
  const incoming = new Map(deliveryRows.map((r) => [r.id, r.n]));

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Объекты</h1>
        <p className="mt-1 text-sm text-slate-600">
          Все разделы показывают данные одного объекта — того, что выбран в шапке.
        </p>
      </div>
      <Card title="Список">
        <ul className="divide-y divide-slate-100">
          {objects.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900">{o.shortName}</div>
                <div className="text-xs text-slate-500">
                  {[o.name !== o.shortName ? o.name : null, o.address].filter(Boolean).join(' · ')}
                </div>
                <div className="text-xs text-slate-500">
                  {STATUS[o.status]} ·{' '}
                  {nodes.get(o.id) ? `узлов в дереве: ${nodes.get(o.id)}` : 'дерево не заполнено'} ·{' '}
                  {incoming.get(o.id) ? `записей прихода: ${incoming.get(o.id)}` : 'прихода нет'}
                </div>
              </div>
              {o.id === current.id ? (
                <span className="text-sm text-emerald-700">открыт сейчас</span>
              ) : (
                <OpenObjectButton code={o.code} href={nodes.get(o.id) ? user.home : '/structures/tree'} />
              )}
            </li>
          ))}
        </ul>
      </Card>
      {canView(user, 'users') ? (
        <Card title="Новый объект" hint="Создаётся пустым: дальше заполняется дерево — корпуса, этажи, конструктивы.">
          <CreateObjectForm />
        </Card>
      ) : null}
    </div>
  );
}
