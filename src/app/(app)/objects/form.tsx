'use client';

import { createObject } from '@/actions/objects';
import { ActionForm, Field, TextInput } from '@/components/forms';

export function CreateObjectForm() {
  return (
    <ActionForm action={createObject} submitLabel="Создать объект">
      <Field label="Короткое название" hint="Видно в шапке">
        <TextInput name="shortName" required maxLength={40} placeholder="ЛПК" />
      </Field>
      <Field label="Полное название" hint="Как в договоре; можно позже">
        <TextInput name="name" maxLength={300} />
      </Field>
      <Field label="Адрес">
        <TextInput name="address" maxLength={300} />
      </Field>
    </ActionForm>
  );
}
