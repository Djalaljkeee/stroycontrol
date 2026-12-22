'use client';

import { useState } from 'react';
import {
  createMaterial,
  createOrganization,
  createUnit,
  createWorkType,
  editMaterial,
  editOrganization,
  editWorkType,
} from '@/actions/catalog';
import { ActionForm, Field, Select, TextInput } from '@/components/forms';
import { CONCRETE_CLASSES, REBAR_CLASSES, REBAR_DIAMETERS } from '@/lib/materials';

type Unit = { code: string; name: string };

export interface EditRow {
  id: number;
  name: string;
  externalCode: string | null;
  isActive: boolean;
  canHide: boolean;
  /** Название собрано из марки и не правится. */
  nameLocked?: boolean;
  /** Только у контрагентов. */
  inn?: string | null;
  note?: string | null;
}

function ExternalCode({ value }: { value?: string | null }) {
  return (
    <Field label="Код 1С" hint="Код или GUID; можно позже">
      <TextInput name="externalCode" maxLength={100} defaultValue={value ?? ''} />
    </Field>
  );
}

function UnitSelect({ units }: { units: Unit[] }) {
  return (
    <Field label="Единица">
      <Select name="unit" required defaultValue="">
        <option value="">выберите</option>
        {units.map((u) => (
          <option key={u.code} value={u.code}>
            {u.code} — {u.name}
          </option>
        ))}
      </Select>
    </Field>
  );
}

function OrganizationFields({ row }: { row?: EditRow }) {
  return (
    <>
      <Field label="ИНН">
        <TextInput name="inn" inputMode="numeric" maxLength={12} defaultValue={row?.inn ?? ''} />
      </Field>
      <ExternalCode value={row?.externalCode} />
      <Field label="Примечание">
        <TextInput name="note" maxLength={500} defaultValue={row?.note ?? ''} />
      </Field>
    </>
  );
}

export function EditForm({ tab, row }: { tab: 'materials' | 'organizations' | 'works' | 'units'; row: EditRow }) {
  const action = tab === 'materials' ? editMaterial : tab === 'organizations' ? editOrganization : editWorkType;
  return (
    <ActionForm action={action} submitLabel="Сохранить" narrow>
      <input type="hidden" name="id" value={row.id} />
      {row.nameLocked ? null : (
        <Field label="Название">
          <TextInput name="name" required maxLength={200} defaultValue={row.name} />
        </Field>
      )}
      {tab === 'organizations' ? <OrganizationFields row={row} /> : <ExternalCode value={row.externalCode} />}
      {row.canHide ? (
        <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
          <input key={String(row.isActive)} type="checkbox" name="isActive" defaultChecked={row.isActive} />
          Показывать в формах ввода
        </label>
      ) : (
        <input type="hidden" name="isActive" value="on" />
      )}
    </ActionForm>
  );
}

export function MaterialForm({ units }: { units: Unit[] }) {
  const [kind, setKind] = useState('concrete');
  return (
    // После отправки React сбрасывает форму — вместе с ней возвращается и вид материала.
    <div onReset={() => setKind('concrete')}>
      <ActionForm action={createMaterial} submitLabel="Добавить" narrow>
        <Field label="Вид">
          <Select name="kind" defaultValue="concrete" onChange={(e) => setKind(e.target.value)}>
            <option value="concrete">Бетон</option>
            <option value="rebar">Арматура</option>
            <option value="other">Другой материал</option>
          </Select>
        </Field>
        {kind === 'concrete' ? (
          <Field label="Класс">
            <Select name="concreteClass" required defaultValue="">
              <option value="">выберите</option>
              {CONCRETE_CLASSES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
        ) : null}
        {kind === 'rebar' ? (
          <>
            <Field label="Диаметр, мм">
              <Select name="rebarDiameter" required defaultValue="">
                <option value="">выберите</option>
                {REBAR_DIAMETERS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </Select>
            </Field>
            <Field label="Класс стали">
              <Select name="rebarClass" required defaultValue="А500">
                {REBAR_CLASSES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
          </>
        ) : null}
        {kind === 'other' ? (
          <>
            <Field label="Название" hint="Пока учитывается только приход, без норм и перерасхода">
              <TextInput name="name" required maxLength={200} placeholder="Гидроизоляция рулонная" />
            </Field>
            <UnitSelect units={units} />
          </>
        ) : null}
        <ExternalCode />
      </ActionForm>
    </div>
  );
}

export function OrganizationForm() {
  return (
    <ActionForm action={createOrganization} submitLabel="Добавить" narrow>
      <Field label="Название">
        <TextInput name="name" required maxLength={200} placeholder="ООО «Бетонный завод»" />
      </Field>
      <OrganizationFields />
    </ActionForm>
  );
}

export function WorkTypeForm({ units }: { units: Unit[] }) {
  return (
    <ActionForm action={createWorkType} submitLabel="Добавить" narrow>
      <Field label="Название">
        <TextInput name="name" required maxLength={200} placeholder="Кладка перегородок" />
      </Field>
      <UnitSelect units={units} />
      <ExternalCode />
    </ActionForm>
  );
}

export function UnitForm() {
  return (
    <ActionForm action={createUnit} submitLabel="Добавить" narrow>
      <Field label="Обозначение" hint="Печатается после числа; потом не меняется">
        <TextInput name="code" required maxLength={12} placeholder="м.п." />
      </Field>
      <Field label="Название">
        <TextInput name="name" required maxLength={200} placeholder="погонный метр" />
      </Field>
      <Field label="Код ОКЕИ">
        <TextInput name="okei" inputMode="numeric" maxLength={4} placeholder="018" />
      </Field>
    </ActionForm>
  );
}
