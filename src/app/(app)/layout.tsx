import Link from 'next/link';
import { redirect } from 'next/navigation';
import { canView, currentUser } from '@/lib/auth';
import { currentObject, listObjects } from '@/lib/objects';
import { SECTIONS } from '@/lib/access';
import { logout } from '@/actions/auth';
import { MobileMenu } from '@/components/mobile-menu';
import { ObjectSwitch } from '@/components/object-switch';

// Выгрузка и учётные записи — справа, а не в меню; часть разделов открывается
// по ссылкам изнутри (nav: false).
const NAV = SECTIONS.filter((s) => s.key !== 'export' && !('nav' in s && s.nav === false));

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  const [object, objects] = await Promise.all([currentObject(), listObjects()]);
  // «Контроль» объединяет две страницы вкладками: пункт есть, если видна хоть одна.
  const nav: { label: string; href: string; caption?: string }[] = NAV.flatMap((item) => {
    if (item.key === 'control') {
      const href = canView(user, 'control') ? '/control' : canView(user, 'dashboard') ? '/dashboard' : null;
      return href ? [{ label: 'Контроль', href }] : [];
    }
    if (!canView(user, item.key)) return [];
    return [{ label: item.label, href: item.href, caption: 'caption' in item ? item.caption : undefined }];
  });

  return (
    <div className="min-h-screen">
      <header className="relative border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-6 px-3 py-2.5 md:justify-start md:px-5">
          <Link href={user.home} className="shrink-0" title="СтройКонтроль">
            <img src="/logo.svg" alt="СтройКонтроль" width={135} height={20} className="h-5 w-auto" />
          </Link>
          <ObjectSwitch
            key={object.code}
            current={object.code}
            objects={objects.map((o) => ({
              code: o.code,
              shortName: o.shortName,
              title: [o.name, o.address].filter(Boolean).join(' · '),
            }))}
          />
          <nav className="hidden flex-1 flex-wrap items-center gap-1 md:flex">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                title={item.caption ? `${item.label} ${item.caption}` : undefined}
                className="rounded px-2.5 py-1 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                {item.label}
                {item.caption ? (
                  <span className="block text-[10px] leading-none text-slate-400">{item.caption}</span>
                ) : null}
              </Link>
            ))}
          </nav>
          {canView(user, 'export') ? (
            <a
              href="/api/export"
              className="hidden rounded border border-slate-300 px-2.5 py-1 text-sm text-slate-700 hover:bg-slate-50 md:block"
            >
              Выгрузить в Excel
            </a>
          ) : null}
          <div className="hidden items-center gap-3 text-xs text-slate-500 md:flex">
            {canView(user, 'catalog') ? (
              <Link href="/catalog" className="hover:text-slate-900">
                Справочники
              </Link>
            ) : null}
            {canView(user, 'users') ? (
              <Link href="/users" className="hover:text-slate-900">
                Учётные записи
              </Link>
            ) : null}
            <Link href="/account" className="hover:text-slate-900" title="Сменить пароль">
              {user.name} · {user.roleName}
            </Link>
            <form action={logout}>
              <button type="submit" className="text-slate-500 underline hover:text-slate-900">
                Выйти
              </button>
            </form>
          </div>
          <MobileMenu>
            <nav className="flex flex-col py-1">
              {nav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded px-2 py-2.5 text-base text-slate-700 active:bg-slate-100"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="mt-1 flex flex-col border-t border-slate-200 pt-2 text-sm text-slate-600">
              {canView(user, 'export') ? (
                <a href="/api/export" className="rounded px-2 py-2.5 active:bg-slate-100">
                  Выгрузить в Excel
                </a>
              ) : null}
              {canView(user, 'catalog') ? (
                <Link href="/catalog" className="rounded px-2 py-2.5 active:bg-slate-100">
                  Справочники
                </Link>
              ) : null}
              {canView(user, 'users') ? (
                <Link href="/users" className="rounded px-2 py-2.5 active:bg-slate-100">
                  Учётные записи
                </Link>
              ) : null}
              <Link href="/account" className="rounded px-2 py-2.5 active:bg-slate-100">
                {user.name} · {user.roleName}
              </Link>
              <form action={logout}>
                <button type="submit" className="w-full rounded px-2 py-2.5 text-left underline active:bg-slate-100">
                  Выйти
                </button>
              </form>
            </div>
          </MobileMenu>
        </div>
      </header>
      <main className="mx-auto max-w-[1600px] px-3 py-4 md:p-5">{children}</main>
    </div>
  );
}
