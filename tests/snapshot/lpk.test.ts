/**
 * Эталон расчётов на рабочих данных ЛПК.
 *
 * В отличие от tests/integration (там данные из import:all), здесь берётся
 * обезличенный снимок рабочей базы — с ручными разнесениями приходов,
 * правками этажей и всем, что вносилось после перехода на систему. Снимок
 * разворачивается в отдельную базу, к нему применяются миграции до текущей
 * головы, и отчёт сверяется с tests/fixtures/lpk-snapshot.digest.json.
 *
 * Главная цель — переделка ядра (мультиобъектность, дерево узлов): миграции
 * меняют схему и id, а цифры по кодам должны остаться теми же. Если отчёт
 * меняется намеренно — пересчитать эталон: npx vitest run tests/snapshot -u
 * и проверить diff глазами. Новый снимок прода: scripts/snapshot-fixture.sh.
 *
 * Без DATABASE_URL (нужен любой Postgres, база создаётся рядом) тест пропускается.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import postgres from 'postgres';
import { reportDigest } from '@/lib/digest';

if (existsSync('.env')) process.loadEnvFile('.env');

const FIXTURE = 'tests/fixtures/lpk-snapshot.sql';
const hasDb = Boolean(process.env.DATABASE_URL);

function dbUrl(base: string, name: string) {
  const u = new URL(base);
  u.pathname = `/${name}`;
  return u.toString();
}

async function admin<T>(base: string, fn: (sql: postgres.Sql) => Promise<T>) {
  const sql = postgres(dbUrl(base, 'postgres'), { max: 1, onnotice: () => {} });
  try {
    return await fn(sql);
  } finally {
    await sql.end();
  }
}

describe.skipIf(!hasDb)('эталон на снимке ЛПК', () => {
  const base = process.env.DATABASE_URL!;
  const name = `${new URL(base || 'postgres://x/stroycontrol').pathname.slice(1)}_snapshot`;
  let digest: ReturnType<typeof reportDigest>;
  let sql: (typeof import('@/db'))['sql'] | undefined;

  beforeAll(async () => {
    await admin(base, async (a) => {
      await a.unsafe(`drop database if exists "${name}"`);
      await a.unsafe(`create database "${name}"`);
    });
    const url = dbUrl(base, name);

    const load = postgres(url, { max: 1, onnotice: () => {} });
    try {
      await load.unsafe(readFileSync(FIXTURE, 'utf8')).simple();
    } finally {
      await load.end();
    }

    execFileSync('npx', ['tsx', 'scripts/migrate.ts'], {
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    });

    // @/db читает DATABASE_URL при загрузке модуля.
    process.env.DATABASE_URL = url;
    const db = await import('@/db');
    sql = db.sql;
    const { buildReport } = await import('@/lib/report');
    digest = reportDigest(await buildReport());
  }, 180_000);

  afterAll(async () => {
    await sql?.end().catch(() => {});
    if (hasDb) await admin(base, (a) => a.unsafe(`drop database if exists "${name}"`)).catch(() => {});
  });

  it('отчёт совпадает с эталоном', async () => {
    await expect(JSON.stringify(digest, null, 1) + '\n').toMatchFileSnapshot('../fixtures/lpk-snapshot.digest.json');
  });
});
