'use client';

import { useState } from 'react';
import { createNode, editNode, relocateNode, removeNode } from '@/actions/tree';
import { ActionForm, Field, Select, TextInput } from '@/components/forms';
import { ELEMENT_KINDS, TYPE_LABEL, type NodeType } from '@/lib/tree-rules';

const NAME_HINT: Record<NodeType, string> = {
  building: 'Корпус А',
  section: 'Секция 1',
  floor: 'Этаж 3',
  zone: 'Захватка 1, оси 1–5',
  element: 'Колонны на отм. +5,920',
};

function Levels({ type, from, to }: { type: NodeType; from?: string | null; to?: string | null }) {
  if (type === 'element') {
    return (
      <Field label="Отметка">
        <TextInput name="levelFrom" defaultValue={from ?? ''} placeholder="+5,920" />
      </Field>
    );
  }
  if (type !== 'floor') return null;
  return (
    <>
      <Field label="Отметка от">
        <TextInput name="levelFrom" defaultValue={from ?? ''} placeholder="+5,920" />
      </Field>
      <Field label="Отметка до">
        <TextInput name="levelTo" defaultValue={to ?? ''} placeholder="+11,920" />
      </Field>
    </>
  );
}

function Kind({ value }: { value?: string | null }) {
  return (
    <Field label="Вид">
      {/* React не обновляет defaultValue у select: без key после сохранения виден прежний вид. */}
      <Select key={value} name="kind" defaultValue={value ?? 'columns'}>
        {ELEMENT_KINDS.map((k) => (
          <option key={k.key} value={k.key}>
            {k.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}

export function EditNodeForm({
  node,
}: {
  node: { id: number; type: NodeType; name: string; levelFrom: string | null; levelTo: string | null; kind: string | null };
}) {
  return (
    <ActionForm action={editNode} submitLabel="Сохранить" narrow>
      <input type="hidden" name="id" value={node.id} />
      <Field label="Название">
        <TextInput name="name" required maxLength={200} defaultValue={node.name} />
      </Field>
      <Levels type={node.type} from={node.levelFrom} to={node.levelTo} />
      {node.type === 'element' ? <Kind value={node.kind} /> : null}
    </ActionForm>
  );
}

export function MoveNodeForm({ id, targets }: { id: number; targets: { id: number; label: string }[] }) {
  return (
    <ActionForm action={relocateNode} submitLabel="Перенести" narrow>
      <input type="hidden" name="id" value={id} />
      <Field label="Перенести в">
        <Select name="parentId" required defaultValue="">
          <option value="">выберите узел</option>
          {targets.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </Select>
      </Field>
    </ActionForm>
  );
}

export function DeleteNodeForm({ id }: { id: number }) {
  return (
    <ActionForm action={removeNode} submitLabel="Удалить" narrow>
      <input type="hidden" name="id" value={id} />
      <p className="text-xs text-slate-500 sm:col-span-2">
        Удалить можно, пока по узлу нет прихода, выполнения и проектных объёмов.
      </p>
    </ActionForm>
  );
}

export function AddNodeForm({
  parentId,
  types,
  lines,
}: {
  parentId: number | null;
  types: NodeType[];
  lines: { id: number; label: string }[];
}) {
  // На этаж чаще всего добавляют конструктив, в корпус — этаж.
  const initial = types.at(-1)!;
  const [type, setType] = useState<NodeType>(initial);
  return (
    // После отправки React сбрасывает форму — вместе с ней возвращается и выбранный тип.
    <div onReset={() => setType(initial)}>
      <ActionForm action={createNode} submitLabel="Добавить" narrow>
        <input type="hidden" name="parentId" value={parentId ?? ''} />
        {types.length > 1 ? (
          <Field label="Что добавить">
            <Select name="type" defaultValue={initial} onChange={(e) => setType(e.target.value as NodeType)}>
              {types.map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABEL[t]}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <input type="hidden" name="type" value={type} />
        )}
        <Field label="Название">
          <TextInput name="name" required maxLength={200} placeholder={NAME_HINT[type]} />
        </Field>
        <Levels type={type} />
        {type === 'floor' ? (
          <Field label="Комплект РД">
            <TextInput name="stage" placeholder="КЖ1" />
          </Field>
        ) : null}
        {type === 'element' ? (
          <>
            <Kind />
            <Field label="Строка договора" hint="Чей объём по КС-6а закрывает конструктив">
              <Select name="contractLineId" defaultValue="">
                <option value="">без строки</option>
                {lines.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </Select>
            </Field>
          </>
        ) : null}
      </ActionForm>
    </div>
  );
}
