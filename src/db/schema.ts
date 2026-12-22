import {
  pgTable,
  text,
  integer,
  numeric,
  date,
  timestamp,
  boolean,
  uniqueIndex,
  index,
  serial,
  check,
  unique,
  foreignKey,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

/**
 * Денежные и объёмные величины хранятся в numeric, а не в double: объёмы бетона
 * суммируются по сотням ТТН, и накопленная ошибка плавающей точки съедает
 * те доли процента, ради которых пилот и делается.
 */
const qty = (name: string) => numeric(name, { precision: 14, scale: 4 });
const money = (name: string) => numeric(name, { precision: 16, scale: 2 });
const ratio = (name: string) => numeric(name, { precision: 6, scale: 4 });

// ─────────────────────────────────────────────────────────────────────────────
// Пользователи и сессии
// ─────────────────────────────────────────────────────────────────────────────

/** foreman — прораб (заливки, списания), supply — снабжение (приходы),
 *  estimator — сметчик (базы сравнения, редакции), viewer — только чтение. */
/**
 * Роль — набор прав, который собирает администратор: какие разделы видны,
 * в какие можно вносить данные и какой экран открывается после входа.
 * Встроенные роли (`isSystem`) переименовывать и настраивать можно, удалять — нет.
 */
export const roles = pgTable('roles', {
  code: text('code').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  /** Разделы, которые роль видит (ключи SECTIONS из src/lib/access.ts). */
  viewSections: text('view_sections').array().notNull().default(sql`'{}'::text[]`),
  /** Разделы, в которые роль вносит данные. */
  writeSections: text('write_sections').array().notNull().default(sql`'{}'::text[]`),
  /** Раздел, который открывается после входа. */
  home: text('home').notNull(),
  isSystem: boolean('is_system').notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(100),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  login: text('login').notNull(),
  name: text('name').notNull(),
  role: text('role').notNull().references(() => roles.code, { onDelete: 'restrict', onUpdate: 'cascade' }),
  passwordHash: text('password_hash').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('users_login_key').on(t.login),
]);

/** Непрозрачный серверный токен сессии. Хранится хэш токена, а не сам токен:
 *  дамп БД не даёт возможности войти под чужой учёткой. */
export const sessions = pgTable('sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('sessions_token_hash_key').on(t.tokenHash),
  index('sessions_user_idx').on(t.userId),
]);

// ─────────────────────────────────────────────────────────────────────────────
// Ядро: объекты, договоры, участники, дерево узлов
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Объект строительства — граница всех данных учёта.
 *
 * `object_id` стоит в каждой таблице объекта, а ссылки между ними составные —
 * `(object_id, structure_id)` → `structures(object_id, id)`: приход одного объекта
 * на конструктив другого база не примет, даже если приложение ошибётся.
 *
 * У составных ссылок с `set null` в миграции стоит `SET NULL (<колонка>)`: обычный
 * вариант обнулил бы и `object_id`. drizzle-kit список колонок не умеет — в новой
 * миграции с такой ссылкой его надо дописать руками.
 */
export const objects = pgTable('objects', {
  id: serial('id').primaryKey(),
  /** Часть адреса страницы: латиница, цифры, дефис. */
  code: text('code').notNull(),
  name: text('name').notNull(),
  shortName: text('short_name').notNull(),
  address: text('address'),
  /** 'planned' | 'active' | 'suspended' | 'done' */
  status: text('status').notNull().default('active'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('objects_code_key').on(t.code),
  check('objects_code_check', sql`${t.code} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  check('objects_status_check', sql`${t.status} in ('planned','active','suspended','done')`),
]);

const objectRef = () => integer('object_id').notNull().references(() => objects.id, { onDelete: 'restrict' });

/** Код или GUID записи в 1С: ключ сопоставления при обмене. Пусто — не сопоставлена. */
const externalCode = () => text('external_code');
/** false — запись скрыта из форм ввода; в прежних документах она остаётся. */
const isActive = () => boolean('is_active').notNull().default(true);

/** Организации — общие на все объекты: один субподрядчик работает на нескольких. */
export const organizations = pgTable('organizations', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  inn: text('inn'),
  note: text('note'),
  externalCode: externalCode(),
  isActive: isActive(),
}, (t) => [
  uniqueIndex('organizations_inn_key').on(t.inn),
  uniqueIndex('organizations_external_code_key').on(t.externalCode),
  check('organizations_inn_check', sql`${t.inn} ~ '^([0-9]{10}|[0-9]{12})$'`),
]);

/** Кем организация приходится объекту. Ролей может быть несколько. */
export const objectParticipants = pgTable('object_participants', {
  id: serial('id').primaryKey(),
  objectId: objectRef(),
  organizationId: integer('organization_id').notNull().references(() => organizations.id, { onDelete: 'restrict' }),
  /** 'customer' | 'general_contractor' | 'subcontractor' | 'designer' | 'supervision' */
  role: text('role').notNull(),
}, (t) => [
  uniqueIndex('object_participants_key').on(t.objectId, t.organizationId, t.role),
  check(
    'object_participants_role_check',
    sql`${t.role} in ('customer','general_contractor','subcontractor','designer','supervision')`,
  ),
]);

/**
 * Договоры объекта: основной с заказчиком, субподрядные и дополнительные
 * соглашения к ним (`kind = 'amendment'`, `parentId` — исходный договор).
 *
 * `revision` — обозначение редакции в `baselines.revision` и `closings.revision`
 * ('ДС5'), по нему соглашение находит свои объёмы.
 */
export const contracts = pgTable('contracts', {
  id: serial('id').primaryKey(),
  objectId: objectRef(),
  parentId: integer('parent_id'),
  /** 'main' | 'subcontract' | 'amendment' */
  kind: text('kind').notNull(),
  number: text('number').notNull(),
  /** Вторая сторона: у основного — заказчик, у субподрядного — субподрядчик. */
  counterpartyId: integer('counterparty_id').references(() => organizations.id, { onDelete: 'restrict' }),
  revision: text('revision'),
  signedAt: date('signed_at'),
  /** С какой даты действуют объёмы редакции. */
  effectiveFrom: date('effective_from'),
  amount: money('amount'),
  note: text('note'),
}, (t) => [
  unique('contracts_object_id_key').on(t.objectId, t.id),
  unique('contracts_number_key').on(t.objectId, t.parentId, t.number).nullsNotDistinct(),
  foreignKey({ name: 'contracts_parent_fk', columns: [t.objectId, t.parentId], foreignColumns: [t.objectId, t.id] })
    .onDelete('restrict'),
  check('contracts_kind_check', sql`${t.kind} in ('main','subcontract','amendment')`),
  check('contracts_parent_check', sql`(${t.kind} = 'amendment') = (${t.parentId} is not null)`),
]);

/**
 * Дерево узлов — физическое место: корпус → секция → этаж → захватка → конструктив.
 * Уровни можно пропускать: у одноэтажного склада узел «конструктив» лежит сразу в корпусе.
 *
 * Не путать со `structures`: там дерево строк договора, где «Колонны ЛПК» — одна
 * позиция КС-6а на все этажи. Здесь те же колонны +5,920 лежат внутри своего этажа.
 * Правится только дерево (src/lib/tree.ts): у каждого узла-этажа есть строка `tiers`,
 * у узла-конструктива — `structures`, и название, отметки, порядок и этаж в них
 * переносит projectNodes в той же транзакции. Расчёты идут по этим двум таблицам.
 *
 * `path` — цепочка id от корня, '/1/4/17/': поддерево выбирается одним
 * `path like '/1/4/%'`. Поле ведёт триггер structure_nodes_path (миграция 0005),
 * он же не даёт замкнуть дерево в кольцо; из приложения `path` не пишется.
 */
export const structureNodes = pgTable('structure_nodes', {
  id: serial('id').primaryKey(),
  objectId: objectRef(),
  parentId: integer('parent_id'),
  /** 'building' | 'section' | 'floor' | 'zone' | 'element' */
  type: text('type').notNull(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  /** Вид конструктива, как `structures.kind`; только у type = 'element'. */
  kind: text('kind'),
  levelFrom: text('level_from'),
  levelTo: text('level_to'),
  path: text('path').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
}, (t) => [
  unique('structure_nodes_object_id_key').on(t.objectId, t.id),
  uniqueIndex('structure_nodes_code_key').on(t.objectId, t.code),
  index('structure_nodes_parent_idx').on(t.parentId),
  index('structure_nodes_path_idx').on(t.path.op('text_pattern_ops')),
  foreignKey({
    name: 'structure_nodes_parent_fk',
    columns: [t.objectId, t.parentId],
    foreignColumns: [t.objectId, t.id],
  }).onDelete('restrict'),
  check('structure_nodes_type_check', sql`${t.type} in ('building','section','floor','zone','element')`),
]);

// ─────────────────────────────────────────────────────────────────────────────
// Справочники
// ─────────────────────────────────────────────────────────────────────────────

/** Единицы измерения: код — то, что печатается после числа ('м3', 'т'). */
export const units = pgTable('units', {
  code: text('code').primaryKey(),
  name: text('name').notNull(),
  /** Код по ОКЕИ: его требуют УПД и обмен с 1С. */
  okei: text('okei'),
}, (t) => [
  uniqueIndex('units_okei_key').on(t.okei),
]);

/** Виды работ для журнала работ и субподрядных договоров. */
export const workTypes = pgTable('work_types', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  unit: text('unit').notNull().references(() => units.code, { onDelete: 'restrict' }),
  externalCode: externalCode(),
  isActive: isActive(),
}, (t) => [
  uniqueIndex('work_types_name_key').on(t.name),
  uniqueIndex('work_types_external_code_key').on(t.externalCode),
]);

/**
 * Позиция учёта.
 *
 * Бетон: одна позиция на класс (В7,5 / В15 / В25 / В30), единица м3.
 * Арматура: агрегатная позиция «Арматура в ассортименте» (т) плюс SKU по
 * диаметру и классу (8-А240 … 32-А500) — ровно как на листе «приходы».
 * Приход и склад ведутся по SKU, базы сравнения (смета/ДС) — по агрегату,
 * потому что смета арматуру по диаметрам не расписывает.
 * Прочие материалы (`kind = 'other'`) пока только приходуются: проектных
 * объёмов и норм расхода у них нет, в перерасход они не попадают.
 */
export const materials = pgTable('materials', {
  id: serial('id').primaryKey(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  /** 'concrete' | 'rebar' | 'other' */
  kind: text('kind').notNull(),
  /** Не меняется после создания: в ней записаны приходы и объёмы. */
  unit: text('unit').notNull().references(() => units.code, { onDelete: 'restrict' }),
  /** Для бетона: 'В7,5' | 'В15' | 'В25' | 'В30'. */
  concreteClass: text('concrete_class'),
  /** Для арматурного SKU: диаметр в мм и класс стали. */
  rebarDiameter: integer('rebar_diameter'),
  rebarClass: text('rebar_class'),
  /** true у агрегатной позиции «Арматура в ассортименте, т». */
  isAggregate: boolean('is_aggregate').notNull().default(false),
  /** SKU ссылается на свой агрегат. */
  aggregateId: integer('aggregate_id').references((): AnyPgColumn => materials.id, { onDelete: 'set null' }),
  externalCode: externalCode(),
  isActive: isActive(),
}, (t) => [
  uniqueIndex('materials_code_key').on(t.code),
  uniqueIndex('materials_external_code_key').on(t.externalCode),
  check('materials_kind_check', sql`${t.kind} in ('concrete','rebar','other')`),
]);

/**
 * Ярус — горизонтальный срез здания между двумя отметками. Второе измерение
 * к дереву конструктивов: КС-6а закрывает работы по видам (колонны всех этажей
 * одной строкой 3.2.1), а площадка живёт ярусами — привозят бетон и арматуру
 * «на стены +5,920…+11,920». Лист «приходы» разнесён именно так.
 *
 * Ярус КЖ0 — вся подземная часть и фундамент БК: там приход исторически
 * разнесён только на этап целиком, без разбивки по конструктивам.
 *
 * `consumptionFromClosings` — приход яруса не разнесён по конструктивам, поэтому
 * списание его конструктивов берётся по процентовке (КЖ0 и ярус 1 на момент
 * перехода). С яруса 2 приход разносится по конструктивам, и списанием служит
 * сама разноска.
 */
export const tiers = pgTable('tiers', {
  id: serial('id').primaryKey(),
  objectId: objectRef(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  /** 'КЖ0' | 'КЖ1' — комплект рабочей документации. */
  stage: text('stage').notNull(),
  levelFrom: text('level_from'),
  levelTo: text('level_to'),
  consumptionFromClosings: boolean('consumption_from_closings').notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
  /** Узел-этаж в `structureNodes`. */
  nodeId: integer('node_id'),
}, (t) => [
  unique('tiers_object_id_key').on(t.objectId, t.id),
  uniqueIndex('tiers_code_key').on(t.objectId, t.code),
  foreignKey({
    name: 'tiers_node_fk',
    columns: [t.objectId, t.nodeId],
    foreignColumns: [structureNodes.objectId, structureNodes.id],
  }).onDelete('set null'),
]);

/**
 * Конструктив. Самоссылочное дерево:
 *   Объект → Раздел (3.1 Фундаментная плита ЛПК) → Конструктив (плита осн.) → Захватка.
 *
 * `code` — номер по смете/КС-6а (3.2.2), по нему сшиваются импорты разных редакций.
 * `estimateShare` — доля сметной строки, если одна строка КС-6а покрывает несколько
 * отметок: строка 3.2.4 «перекрытия» одна на 9 отметок, и до выпуска КЖ проектный
 * объём отметки берётся пропорционально.
 */
export const structures = pgTable('structures', {
  id: serial('id').primaryKey(),
  objectId: objectRef(),
  parentId: integer('parent_id'),
  code: text('code').notNull(),
  name: text('name').notNull(),
  /** 'object' | 'section' | 'slab' | 'columns' | 'floor' | 'wall' | 'stairs' | 'prep' | 'pit' | 'other' */
  kind: text('kind').notNull(),
  /** Отметка, например '-0,080' или '+5,900'. */
  level: text('level'),
  estimateShare: ratio('estimate_share'),
  /** Ярус, к которому относится конструктив целиком. У строк КС-6а на все этажи
   *  (колонны, перекрытия) пусто — ярус есть у их дочерних захваток. */
  tierId: integer('tier_id'),
  sortOrder: integer('sort_order').notNull().default(0),
  /** Узел-конструктив в `structureNodes`; пусто у строк договора на несколько этажей. */
  nodeId: integer('node_id'),
}, (t) => [
  unique('structures_object_id_key').on(t.objectId, t.id),
  uniqueIndex('structures_code_key').on(t.objectId, t.code),
  index('structures_parent_idx').on(t.parentId),
  index('structures_tier_idx').on(t.tierId),
  foreignKey({ name: 'structures_parent_fk', columns: [t.objectId, t.parentId], foreignColumns: [t.objectId, t.id] })
    .onDelete('cascade'),
  foreignKey({
    name: 'structures_tier_fk',
    columns: [t.objectId, t.tierId],
    foreignColumns: [tiers.objectId, tiers.id],
  }).onDelete('set null'),
  foreignKey({
    name: 'structures_node_fk',
    columns: [t.objectId, t.nodeId],
    foreignColumns: [structureNodes.objectId, structureNodes.id],
  }).onDelete('set null'),
]);

/**
 * Нормативный коэффициент расхода.
 *
 * Бетон 1,05 — выведен из ресурсной: плита 1580+73 м3 конструктива → 1736 м3
 * закупки, колонны 813,75 → 854,4, перекрытия 4826 → 5067.
 * Арматура 1,10 — указано в ресурсной прямым текстом: «Красх = 1,1».
 *
 * `structureKind = null` — правило по умолчанию для вида материала;
 * `structureId` заполняется только для точечного переопределения.
 */
export const norms = pgTable('norms', {
  id: serial('id').primaryKey(),
  objectId: objectRef(),
  materialKind: text('material_kind').notNull(),
  structureKind: text('structure_kind'),
  structureId: integer('structure_id'),
  kLoss: ratio('k_loss').notNull(),
  source: text('source').notNull(),
  note: text('note'),
}, (t) => [
  index('norms_object_idx').on(t.objectId),
  foreignKey({
    name: 'norms_structure_fk',
    columns: [t.objectId, t.structureId],
    foreignColumns: [structures.objectId, structures.id],
  }).onDelete('cascade'),
]);

/**
 * Цена. Два слоя:
 *   'cost'     — себестоимость по ресурсной (В25 7508, В30 7823, арматура 54 000 ₽/т);
 *   'contract' — договорная по КС-6а     (В25 8258, В30 8605, арматура 60 905 ₽/т).
 * Перерасход в рублях считается по себестоимости — это реальная потеря подрядчика.
 */
export const prices = pgTable('prices', {
  id: serial('id').primaryKey(),
  objectId: objectRef(),
  materialId: integer('material_id').notNull().references(() => materials.id, { onDelete: 'cascade' }),
  /** 'cost' | 'contract' */
  layer: text('layer').notNull(),
  value: money('value').notNull(),
  revision: text('revision').notNull(),
}, (t) => [
  uniqueIndex('prices_material_layer_revision_key').on(t.objectId, t.materialId, t.layer, t.revision),
  check('prices_layer_check', sql`${t.layer} in ('cost','contract')`),
]);

// ─────────────────────────────────────────────────────────────────────────────
// Базы сравнения
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Опорный объём по паре (конструктив, материал). Хранится строками, а не
 * колонками, — чтобы новая редакция ДС или новый выпуск КЖ добавлялись без
 * миграции и была видна история: арматура плиты ЛПК 122 т (смета) → 214,7 т (ДС3).
 *
 * source:
 *   'estimate' — ресурсная (смета подрядчика);
 *   'contract' — КС-6а действующей редакции ДС;
 *   'project'  — ведомости расхода бетона/стали из КЖ (самое точное).
 *
 * `designQuantity` — конструктивный объём (то, что реально должно оказаться
 * в теле конструкции), `purchaseQuantity` — объём закупки с учётом К.
 * Для строк КС-6а «Устройство монолитных…» заполняется первое,
 * для строк «Поставка бетона/арматуры…» — второе.
 */
export const baselines = pgTable('baselines', {
  id: serial('id').primaryKey(),
  objectId: objectRef(),
  /** Пусто у базы на ярус целиком: проект КЖ0 на листе «приходы» не разложен
   *  по конструктивам. Такие строки видны только в разрезе ярусов. */
  structureId: integer('structure_id'),
  tierId: integer('tier_id'),
  materialId: integer('material_id').notNull().references(() => materials.id, { onDelete: 'cascade' }),
  source: text('source').notNull(),
  revision: text('revision').notNull(),
  designQuantity: qty('design_quantity'),
  purchaseQuantity: qty('purchase_quantity'),
  effectiveFrom: date('effective_from').notNull(),
  note: text('note'),
}, (t) => [
  uniqueIndex('baselines_key').on(t.structureId, t.materialId, t.source, t.revision),
  uniqueIndex('baselines_tier_key')
    .on(t.tierId, t.materialId, t.source, t.revision)
    .where(sql`${t.structureId} is null`),
  check('baselines_source_check', sql`${t.source} in ('estimate','contract','project')`),
  check('baselines_target_check', sql`${t.structureId} is not null or ${t.tierId} is not null`),
  index('baselines_object_idx').on(t.objectId),
  foreignKey({
    name: 'baselines_structure_fk',
    columns: [t.objectId, t.structureId],
    foreignColumns: [structures.objectId, structures.id],
  }).onDelete('cascade'),
  foreignKey({
    name: 'baselines_tier_fk',
    columns: [t.objectId, t.tierId],
    foreignColumns: [tiers.objectId, tiers.id],
  }).onDelete('cascade'),
]);

// ─────────────────────────────────────────────────────────────────────────────
// Факт
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Захватка заливки — единица, вокруг которой строится весь учёт:
 * «залили такой-то объём такой-то конструкции».
 *
 * `designVolumeM3` — проектный объём захватки. Именно с ним, умноженным на К,
 * сравнивается фактически принятый по ТТН бетон.
 */
export const pours = pgTable('pours', {
  id: serial('id').primaryKey(),
  objectId: objectRef(),
  structureId: integer('structure_id').notNull(),
  label: text('label').notNull(),
  pouredAt: date('poured_at').notNull(),
  designVolumeM3: qty('design_volume_m3').notNull(),
  concreteMaterialId: integer('concrete_material_id').notNull().references(() => materials.id, { onDelete: 'restrict' }),
  /** 'planned' | 'in_progress' | 'done' — в расчёт выполненного идут только 'done'. */
  status: text('status').notNull().default('planned'),
  note: text('note'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('pours_structure_idx').on(t.structureId),
  index('pours_date_idx').on(t.pouredAt),
  check('pours_status_check', sql`${t.status} in ('planned','in_progress','done')`),
  unique('pours_object_id_key').on(t.objectId, t.id),
  foreignKey({
    name: 'pours_structure_fk',
    columns: [t.objectId, t.structureId],
    foreignColumns: [structures.objectId, structures.id],
  }).onDelete('restrict'),
]);

/**
 * Приход материала и его разнесение.
 *
 * Разнести приход можно на трёх уровнях точности:
 *   - `structureId` — на конструктив яруса («стены +5,920…+11,920»). Это и есть
 *     списание: бетон не складируется, а арматура, привезённая под захватку,
 *     идёт в неё же — ровно так ведётся лист «приходы»;
 *   - `pourId` — на конкретную захватку; конструктив берётся из неё;
 *   - только `tierId` — на ярус целиком, без разбивки (история КЖ0 и яруса 1).
 *     Такой приход считается разнесённым, но списанием не является: списание
 *     конструктивов этих ярусов идёт по процентовке.
 *
 * Бетон без разнесения — неподтверждённый расход (`needsAllocation`).
 * Арматура без разнесения лежит на складе и списывается актом монтажа (`issues`).
 */
export const deliveries = pgTable('deliveries', {
  id: serial('id').primaryKey(),
  objectId: objectRef(),
  date: date('date').notNull(),
  materialId: integer('material_id').notNull().references(() => materials.id, { onDelete: 'restrict' }),
  quantity: qty('quantity').notNull(),
  structureId: integer('structure_id'),
  tierId: integer('tier_id'),
  pourId: integer('pour_id'),
  ttnNumber: text('ttn_number'),
  supplierId: integer('supplier_id').references(() => organizations.id, { onDelete: 'restrict' }),
  unitPrice: money('unit_price'),
  /** true у импортированных приходов бетона без привязки к захватке. */
  needsAllocation: boolean('needs_allocation').notNull().default(false),
  source: text('source').notNull().default('manual'),
  note: text('note'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('deliveries_material_date_idx').on(t.materialId, t.date),
  index('deliveries_pour_idx').on(t.pourId),
  index('deliveries_structure_idx').on(t.structureId),
  index('deliveries_tier_idx').on(t.tierId),
  index('deliveries_object_idx').on(t.objectId),
  foreignKey({
    name: 'deliveries_structure_fk',
    columns: [t.objectId, t.structureId],
    foreignColumns: [structures.objectId, structures.id],
  }).onDelete('restrict'),
  foreignKey({
    name: 'deliveries_tier_fk',
    columns: [t.objectId, t.tierId],
    foreignColumns: [tiers.objectId, tiers.id],
  }).onDelete('restrict'),
  foreignKey({
    name: 'deliveries_pour_fk',
    columns: [t.objectId, t.pourId],
    foreignColumns: [pours.objectId, pours.id],
  }).onDelete('set null'),
]);

/**
 * Списание материала на конструктив.
 *
 * Основной случай — арматура со склада: акт монтажа списывает тоннаж на
 * конструктив либо на захватку (каркас часто вяжется задолго до заливки).
 *
 * Второй случай — списание по процентовке (`source = 'ks6a'`) в ярусах, где приход
 * разнесён только на ярус целиком (`tiers.consumptionFromClosings`). Там нет
 * другой записи о том, сколько ушло в конкретный конструктив, и импорт копирует
 * закрытый объём из `closings`. В остальных ярусах списанием служит разноска
 * прихода, и такие записи не создаются — двойного учёта нет.
 */
export const issues = pgTable('issues', {
  id: serial('id').primaryKey(),
  objectId: objectRef(),
  date: date('date').notNull(),
  materialId: integer('material_id').notNull().references(() => materials.id, { onDelete: 'restrict' }),
  quantity: qty('quantity').notNull(),
  structureId: integer('structure_id').notNull(),
  pourId: integer('pour_id'),
  document: text('document'),
  source: text('source').notNull().default('manual'),
  note: text('note'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('issues_material_date_idx').on(t.materialId, t.date),
  index('issues_structure_idx').on(t.structureId),
  index('issues_object_idx').on(t.objectId),
  foreignKey({
    name: 'issues_structure_fk',
    columns: [t.objectId, t.structureId],
    foreignColumns: [structures.objectId, structures.id],
  }).onDelete('restrict'),
  foreignKey({
    name: 'issues_pour_fk',
    columns: [t.objectId, t.pourId],
    foreignColumns: [pours.objectId, pours.id],
  }).onDelete('set null'),
]);

/**
 * Процентовка — объём, закрытый перед заказчиком по журналу КС-6а за месяц.
 *
 * Это не списание: «запроцентовано» отвечает на вопрос «сколько нам оплатят»,
 * а приход и списание — «сколько привезли и куда ушло». Разница между ними
 * («приход − запроцентовано») — главный контроль листа «приходы»: привезённое,
 * но ещё не закрытое, либо закрытое без подтверждения приходом.
 *
 * `quantity` — в единицах строки поставки КС-6а (м3 закупки, т арматуры);
 * `designQuantity` — конструктивный объём по строке работ того же месяца, по нему
 * считается выполнение. Пишется на захватку яруса, если её удаётся определить,
 * иначе на конструктив.
 */
export const closings = pgTable('closings', {
  id: serial('id').primaryKey(),
  objectId: objectRef(),
  /** Последний день закрываемого месяца. */
  period: date('period').notNull(),
  structureId: integer('structure_id').notNull(),
  materialId: integer('material_id').notNull().references(() => materials.id, { onDelete: 'restrict' }),
  quantity: qty('quantity').notNull(),
  designQuantity: qty('design_quantity'),
  revision: text('revision'),
  document: text('document'),
  source: text('source').notNull().default('manual'),
  note: text('note'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('closings_structure_idx').on(t.structureId),
  index('closings_period_idx').on(t.period),
  index('closings_object_idx').on(t.objectId),
  foreignKey({
    name: 'closings_structure_fk',
    columns: [t.objectId, t.structureId],
    foreignColumns: [structures.objectId, structures.id],
  }).onDelete('restrict'),
]);

/**
 * Правило загрузки КС-6а: какая строка договора к какому конструктиву относится.
 *
 * 'work' — строка работ, её объём задаёт выполнение конструктива (несколько строк
 * суммируются); 'supply' — строка поставки, даёт закрытое количество материала.
 *
 * `marker` — фрагмент наименования, если номер в КС повторяется: в ДС5 строка 3.2.8
 * есть и у стен КЖ0, и у стен КЖ1. `revisions` пусто — правило действует во всех
 * редакциях; правило с явной редакцией важнее общего: плита ЛПК по ДС2 — В25,
 * а в остальных редакциях — В30.
 */
export const ks6aLines = pgTable('ks6a_lines', {
  id: serial('id').primaryKey(),
  objectId: objectRef(),
  structureId: integer('structure_id').notNull(),
  /** 'work' | 'supply' */
  role: text('role').notNull(),
  /** Номер по смете без точки в конце: '3.2.8'. */
  code: text('code').notNull(),
  marker: text('marker'),
  materialId: integer('material_id').references(() => materials.id, { onDelete: 'restrict' }),
  revisions: text('revisions').array(),
  sortOrder: integer('sort_order').notNull().default(0),
}, (t) => [
  unique('ks6a_lines_key').on(t.objectId, t.structureId, t.role, t.code, t.marker, t.revisions).nullsNotDistinct(),
  foreignKey({
    name: 'ks6a_lines_structure_fk',
    columns: [t.objectId, t.structureId],
    foreignColumns: [structures.objectId, structures.id],
  }).onDelete('cascade'),
  check('ks6a_lines_role_check', sql`${t.role} in ('work','supply')`),
  check('ks6a_lines_material_check', sql`(${t.role} = 'supply') = (${t.materialId} is not null)`),
  check('ks6a_lines_revisions_check', sql`cardinality(${t.revisions}) > 0`),
]);

/** Кто и что менял — на пилоте данные вводят несколько человек. */
export const auditLog = pgTable('audit_log', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  /** Пусто у действий вне объекта: пользователи, роли. */
  objectId: integer('object_id').references(() => objects.id, { onDelete: 'set null' }),
  action: text('action').notNull(),
  entity: text('entity').notNull(),
  entityId: integer('entity_id'),
  payload: text('payload'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('audit_created_idx').on(t.createdAt)]);
