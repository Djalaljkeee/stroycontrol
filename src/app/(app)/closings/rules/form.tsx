'use client';

import { useState } from 'react';
import { addKs6aLine } from '@/actions/ks6a-rules';
import { ActionForm, Field, Select, TextInput } from '@/components/forms';

export function RuleForm({
  structures,
  materials,
  revisions,
}: {
  structures: { id: number; label: string }[];
  materials: { id: number; name: string }[];
  revisions: string[];
}) {
  const [role, setRole] = useState('supply');
  return (
    <ActionForm action={addKs6aLine} submitLabel="Добавить">
      <Field label="Конструктив">
        <Select name="structureId" required defaultValue="">
          <option value="">выберите конструктив</option>
          {structures.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Строка">
        <Select name="role" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="supply">поставки (бетон, арматура)</option>
          <option value="work">работ (устройство конструкции)</option>
        </Select>
      </Field>
      <Field label="Номер по смете">
        <TextInput name="code" required placeholder="3.2.8" />
      </Field>
      {role === 'supply' ? (
        <Field label="Материал">
          <Select name="materialId" required defaultValue="">
            <option value="">выберите материал</option>
            {materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}
      <Field label="Фрагмент наименования" hint="Нужен, если номер в КС-6а повторяется">
        <TextInput name="marker" placeholder="КЖ1" />
      </Field>
      {revisions.length > 0 ? (
        <fieldset>
          <legend className="text-xs text-slate-600">Только в редакциях</legend>
          <div className="mt-2 flex flex-wrap gap-3 text-sm">
            {revisions.map((r) => (
              <label key={r} className="flex items-center gap-1.5">
                <input type="checkbox" name="revisions" value={r} />
                {r}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
    </ActionForm>
  );
}
