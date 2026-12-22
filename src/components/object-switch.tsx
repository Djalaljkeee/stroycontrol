'use client';

import { useEffect } from 'react';
import { OBJECT_COOKIE, OBJECT_COOKIE_MAX_AGE } from '@/lib/object-cookie';

export interface ObjectOption {
  code: string;
  shortName: string;
  title: string;
}

const ALL = '';

const chosenCode = () => document.cookie.match(new RegExp(`(?:^|; )${OBJECT_COOKIE}=([^;]*)`))?.[1];

/** Полная загрузка, а не переход: в формах не должно остаться ничего от прежнего объекта. */
function openObject(code: string, href: string) {
  document.cookie = `${OBJECT_COOKIE}=${code}; path=/; max-age=${OBJECT_COOKIE_MAX_AGE}; samesite=lax`;
  window.location.assign(href);
}

export function ObjectSwitch({ current, objects }: { current: string; objects: ObjectOption[] }) {
  // Объект переключили в другой вкладке: здесь на экране ещё прежний, а запись
  // ушла бы в новый. Вернулись на вкладку — перезагружаем её.
  useEffect(() => {
    const check = () => {
      const code = chosenCode();
      if (document.visibilityState === 'visible' && code !== current && objects.some((o) => o.code === code)) {
        window.location.reload();
      }
    };
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', check);
    return () => {
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
      window.removeEventListener('pageshow', check);
    };
  }, [current, objects]);

  return (
    <select
      aria-label="Объект"
      title={objects.find((o) => o.code === current)?.title}
      defaultValue={current}
      onChange={(e) => {
        const code = e.target.value;
        if (code === ALL) {
          e.target.value = current;
          window.location.assign('/objects');
        } else {
          openObject(code, window.location.pathname);
        }
      }}
      className="min-w-0 flex-1 truncate rounded border border-transparent bg-slate-100 px-2 py-1 text-sm font-medium text-slate-800 hover:border-slate-300 md:max-w-56 md:flex-none"
    >
      {objects.map((o) => (
        <option key={o.code} value={o.code}>
          {o.shortName}
        </option>
      ))}
      <option value={ALL}>Все объекты…</option>
    </select>
  );
}

export function OpenObjectButton({ code, href }: { code: string; href: string }) {
  return (
    <button
      type="button"
      onClick={() => openObject(code, href)}
      className="rounded border border-slate-300 px-2.5 py-1 text-sm text-slate-700 hover:bg-slate-50"
    >
      Открыть
    </button>
  );
}
