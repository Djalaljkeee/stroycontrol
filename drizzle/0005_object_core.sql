CREATE TABLE "contracts" (
	"id" serial PRIMARY KEY NOT NULL,
	"object_id" integer NOT NULL,
	"parent_id" integer,
	"kind" text NOT NULL,
	"number" text NOT NULL,
	"counterparty_id" integer,
	"revision" text,
	"signed_at" date,
	"effective_from" date,
	"amount" numeric(16, 2),
	"note" text,
	CONSTRAINT "contracts_object_id_key" UNIQUE("object_id","id"),
	CONSTRAINT "contracts_number_key" UNIQUE NULLS NOT DISTINCT("object_id","parent_id","number"),
	CONSTRAINT "contracts_kind_check" CHECK ("contracts"."kind" in ('main','subcontract','amendment')),
	CONSTRAINT "contracts_parent_check" CHECK (("contracts"."kind" = 'amendment') = ("contracts"."parent_id" is not null))
);
--> statement-breakpoint
CREATE TABLE "object_participants" (
	"id" serial PRIMARY KEY NOT NULL,
	"object_id" integer NOT NULL,
	"organization_id" integer NOT NULL,
	"role" text NOT NULL,
	CONSTRAINT "object_participants_role_check" CHECK ("object_participants"."role" in ('customer','general_contractor','subcontractor','designer','supervision'))
);
--> statement-breakpoint
CREATE TABLE "objects" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"short_name" text NOT NULL,
	"address" text,
	"status" text DEFAULT 'active' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "objects_code_check" CHECK ("objects"."code" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "objects_status_check" CHECK ("objects"."status" in ('planned','active','suspended','done'))
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"inn" text,
	"note" text,
	CONSTRAINT "organizations_inn_check" CHECK ("organizations"."inn" ~ '^([0-9]{10}|[0-9]{12})$')
);
--> statement-breakpoint
CREATE TABLE "structure_nodes" (
	"id" serial PRIMARY KEY NOT NULL,
	"object_id" integer NOT NULL,
	"parent_id" integer,
	"type" text NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"kind" text,
	"level_from" text,
	"level_to" text,
	"path" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "structure_nodes_object_id_key" UNIQUE("object_id","id"),
	CONSTRAINT "structure_nodes_type_check" CHECK ("structure_nodes"."type" in ('building','section','floor','zone','element'))
);
--> statement-breakpoint
ALTER TABLE "baselines" DROP CONSTRAINT "baselines_structure_id_structures_id_fk";
--> statement-breakpoint
ALTER TABLE "baselines" DROP CONSTRAINT "baselines_tier_id_tiers_id_fk";
--> statement-breakpoint
ALTER TABLE "closings" DROP CONSTRAINT "closings_structure_id_structures_id_fk";
--> statement-breakpoint
ALTER TABLE "deliveries" DROP CONSTRAINT "deliveries_structure_id_structures_id_fk";
--> statement-breakpoint
ALTER TABLE "deliveries" DROP CONSTRAINT "deliveries_tier_id_tiers_id_fk";
--> statement-breakpoint
ALTER TABLE "deliveries" DROP CONSTRAINT "deliveries_pour_id_pours_id_fk";
--> statement-breakpoint
ALTER TABLE "issues" DROP CONSTRAINT "issues_structure_id_structures_id_fk";
--> statement-breakpoint
ALTER TABLE "issues" DROP CONSTRAINT "issues_pour_id_pours_id_fk";
--> statement-breakpoint
ALTER TABLE "norms" DROP CONSTRAINT "norms_structure_id_structures_id_fk";
--> statement-breakpoint
ALTER TABLE "pours" DROP CONSTRAINT "pours_structure_id_structures_id_fk";
--> statement-breakpoint
ALTER TABLE "structures" DROP CONSTRAINT "structures_parent_id_structures_id_fk";
--> statement-breakpoint
ALTER TABLE "structures" DROP CONSTRAINT "structures_tier_id_tiers_id_fk";
--> statement-breakpoint
DROP INDEX "prices_material_layer_revision_key";
--> statement-breakpoint
DROP INDEX "structures_code_key";
--> statement-breakpoint
DROP INDEX "tiers_code_key";
--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "object_id" integer;
--> statement-breakpoint
ALTER TABLE "baselines" ADD COLUMN "object_id" integer;
--> statement-breakpoint
ALTER TABLE "closings" ADD COLUMN "object_id" integer;
--> statement-breakpoint
ALTER TABLE "deliveries" ADD COLUMN "object_id" integer;
--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "object_id" integer;
--> statement-breakpoint
ALTER TABLE "norms" ADD COLUMN "object_id" integer;
--> statement-breakpoint
ALTER TABLE "pours" ADD COLUMN "object_id" integer;
--> statement-breakpoint
ALTER TABLE "prices" ADD COLUMN "object_id" integer;
--> statement-breakpoint
ALTER TABLE "structures" ADD COLUMN "object_id" integer;
--> statement-breakpoint
ALTER TABLE "structures" ADD COLUMN "node_id" integer;
--> statement-breakpoint
ALTER TABLE "tiers" ADD COLUMN "object_id" integer;
--> statement-breakpoint
ALTER TABLE "tiers" ADD COLUMN "node_id" integer;
--> statement-breakpoint
ALTER TABLE "pours" ADD CONSTRAINT "pours_object_id_key" UNIQUE("object_id","id");
--> statement-breakpoint
ALTER TABLE "structures" ADD CONSTRAINT "structures_object_id_key" UNIQUE("object_id","id");
--> statement-breakpoint
ALTER TABLE "tiers" ADD CONSTRAINT "tiers_object_id_key" UNIQUE("object_id","id");
--> statement-breakpoint
-- path ведёт база: '/<корень>/…/<свой id>/'. Значение из запроса игнорируется.
CREATE FUNCTION structure_nodes_set_path() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE parent_path text;
BEGIN
  IF NEW.parent_id IS NULL THEN
    NEW.path := '/' || NEW.id || '/';
    RETURN NEW;
  END IF;
  -- Встречные переносы двух узлов друг в друга по отдельности законны, а вместе
  -- дают кольцо — поэтому переносы внутри объекта идут по одному.
  IF TG_OP = 'UPDATE' AND NEW.parent_id IS DISTINCT FROM OLD.parent_id THEN
    PERFORM 1 FROM public.objects WHERE id = NEW.object_id FOR NO KEY UPDATE;
  END IF;
  SELECT path INTO parent_path FROM public.structure_nodes
    WHERE id = NEW.parent_id AND object_id = NEW.object_id;
  IF parent_path IS NULL THEN
    RAISE EXCEPTION 'Узел %: родитель % не найден в объекте %', NEW.code, NEW.parent_id, NEW.object_id
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF parent_path LIKE '%/' || NEW.id || '/%' THEN
    RAISE EXCEPTION 'Узел % нельзя перенести внутрь самого себя', NEW.code USING ERRCODE = 'check_violation';
  END IF;
  NEW.path := parent_path || NEW.id || '/';
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE FUNCTION structure_nodes_move_children() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Каждый ребёнок пересчитает path своим BEFORE-триггером и передвинет своих детей.
  UPDATE public.structure_nodes SET path = '' WHERE parent_id = NEW.id;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER structure_nodes_path BEFORE INSERT OR UPDATE ON "structure_nodes"
  FOR EACH ROW EXECUTE FUNCTION structure_nodes_set_path();
--> statement-breakpoint
CREATE TRIGGER structure_nodes_path_children AFTER UPDATE ON "structure_nodes"
  FOR EACH ROW WHEN (OLD.path IS DISTINCT FROM NEW.path) EXECUTE FUNCTION structure_nodes_move_children();
--> statement-breakpoint
-- ── Перенос данных ──────────────────────────────────────────────────────────
-- До этой миграции в базе мог быть только один объект — ЛПК, он же корень
-- structures. На пустой базе все запросы ниже ничего не делают.
INSERT INTO "objects" ("code","name","short_name","address")
  SELECT 'lpk', "name", "code", 'г. Москва, г. Зеленоград, проспект Генерала Алексеева, 50Б'
  FROM "structures" WHERE "parent_id" IS NULL AND "kind" = 'object' AND "code" = 'ЛПК';
--> statement-breakpoint
UPDATE "baselines" SET "object_id" = (SELECT "id" FROM "objects" WHERE "code" = 'lpk');
--> statement-breakpoint
UPDATE "closings" SET "object_id" = (SELECT "id" FROM "objects" WHERE "code" = 'lpk');
--> statement-breakpoint
UPDATE "deliveries" SET "object_id" = (SELECT "id" FROM "objects" WHERE "code" = 'lpk');
--> statement-breakpoint
UPDATE "issues" SET "object_id" = (SELECT "id" FROM "objects" WHERE "code" = 'lpk');
--> statement-breakpoint
UPDATE "norms" SET "object_id" = (SELECT "id" FROM "objects" WHERE "code" = 'lpk');
--> statement-breakpoint
UPDATE "pours" SET "object_id" = (SELECT "id" FROM "objects" WHERE "code" = 'lpk');
--> statement-breakpoint
UPDATE "prices" SET "object_id" = (SELECT "id" FROM "objects" WHERE "code" = 'lpk');
--> statement-breakpoint
UPDATE "structures" SET "object_id" = (SELECT "id" FROM "objects" WHERE "code" = 'lpk');
--> statement-breakpoint
UPDATE "tiers" SET "object_id" = (SELECT "id" FROM "objects" WHERE "code" = 'lpk');
--> statement-breakpoint
-- Действия с пользователями и ролями к объекту не относятся.
UPDATE "audit_log" SET "object_id" = (SELECT "id" FROM "objects" WHERE "code" = 'lpk')
  WHERE "entity" NOT IN ('user','role');
--> statement-breakpoint
INSERT INTO "contracts" ("object_id","kind","number")
  SELECT "id", 'main', '05/02-06/2026' FROM "objects" WHERE "code" = 'lpk';
--> statement-breakpoint
-- Дополнительные соглашения — по редакциям договорных баз (ДС2, ДС3, ДС5).
INSERT INTO "contracts" ("object_id","parent_id","kind","number","revision","effective_from")
  SELECT c."object_id", c."id", 'amendment', b."revision", b."revision", min(b."effective_from")
  FROM "contracts" c JOIN "baselines" b ON b."object_id" = c."object_id" AND b."source" = 'contract'
  WHERE c."kind" = 'main'
  GROUP BY c."object_id", c."id", b."revision" ORDER BY min(b."effective_from");
--> statement-breakpoint
-- Узлы: корпус → этажи → конструктивы этажей. То же строит src/lib/nodes.ts.
INSERT INTO "structure_nodes" ("object_id","type","code","name")
  SELECT o."id", 'building', o."short_name", o."name" FROM "objects" o WHERE o."code" = 'lpk';
--> statement-breakpoint
INSERT INTO "structure_nodes" ("object_id","parent_id","type","code","name","level_from","level_to","sort_order")
  SELECT t."object_id", b."id", 'floor', t."code", t."name", t."level_from", t."level_to", t."sort_order"
  FROM "tiers" t JOIN "structure_nodes" b ON b."object_id" = t."object_id" AND b."type" = 'building'
  ORDER BY t."sort_order";
--> statement-breakpoint
UPDATE "tiers" t SET "node_id" = n."id" FROM "structure_nodes" n
  WHERE n."object_id" = t."object_id" AND n."type" = 'floor' AND n."code" = t."code";
--> statement-breakpoint
INSERT INTO "structure_nodes" ("object_id","parent_id","type","code","name","kind","level_from","sort_order")
  SELECT s."object_id", t."node_id", 'element', s."code", s."name", s."kind", s."level", s."sort_order"
  FROM "structures" s JOIN "tiers" t ON t."id" = s."tier_id" ORDER BY s."sort_order";
--> statement-breakpoint
UPDATE "structures" s SET "node_id" = n."id" FROM "structure_nodes" n
  WHERE n."object_id" = s."object_id" AND n."type" = 'element' AND n."code" = s."code";
--> statement-breakpoint
ALTER TABLE "baselines" ALTER COLUMN "object_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "closings" ALTER COLUMN "object_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "deliveries" ALTER COLUMN "object_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "issues" ALTER COLUMN "object_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "norms" ALTER COLUMN "object_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "pours" ALTER COLUMN "object_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "prices" ALTER COLUMN "object_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "structures" ALTER COLUMN "object_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "tiers" ALTER COLUMN "object_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_object_id_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "public"."objects"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_counterparty_id_organizations_id_fk" FOREIGN KEY ("counterparty_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_parent_fk" FOREIGN KEY ("object_id","parent_id") REFERENCES "public"."contracts"("object_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "object_participants" ADD CONSTRAINT "object_participants_object_id_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "public"."objects"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "object_participants" ADD CONSTRAINT "object_participants_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "structure_nodes" ADD CONSTRAINT "structure_nodes_object_id_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "public"."objects"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "structure_nodes" ADD CONSTRAINT "structure_nodes_parent_fk" FOREIGN KEY ("object_id","parent_id") REFERENCES "public"."structure_nodes"("object_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "object_participants_key" ON "object_participants" USING btree ("object_id","organization_id","role");
--> statement-breakpoint
CREATE UNIQUE INDEX "objects_code_key" ON "objects" USING btree ("code");
--> statement-breakpoint
CREATE UNIQUE INDEX "organizations_inn_key" ON "organizations" USING btree ("inn");
--> statement-breakpoint
CREATE UNIQUE INDEX "structure_nodes_code_key" ON "structure_nodes" USING btree ("object_id","code");
--> statement-breakpoint
CREATE INDEX "structure_nodes_parent_idx" ON "structure_nodes" USING btree ("parent_id");
--> statement-breakpoint
CREATE INDEX "structure_nodes_path_idx" ON "structure_nodes" USING btree ("path" text_pattern_ops);
--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_object_id_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "public"."objects"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "baselines" ADD CONSTRAINT "baselines_object_id_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "public"."objects"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "baselines" ADD CONSTRAINT "baselines_structure_fk" FOREIGN KEY ("object_id","structure_id") REFERENCES "public"."structures"("object_id","id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "baselines" ADD CONSTRAINT "baselines_tier_fk" FOREIGN KEY ("object_id","tier_id") REFERENCES "public"."tiers"("object_id","id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "closings" ADD CONSTRAINT "closings_object_id_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "public"."objects"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "closings" ADD CONSTRAINT "closings_structure_fk" FOREIGN KEY ("object_id","structure_id") REFERENCES "public"."structures"("object_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_object_id_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "public"."objects"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_structure_fk" FOREIGN KEY ("object_id","structure_id") REFERENCES "public"."structures"("object_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_tier_fk" FOREIGN KEY ("object_id","tier_id") REFERENCES "public"."tiers"("object_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_pour_fk" FOREIGN KEY ("object_id","pour_id") REFERENCES "public"."pours"("object_id","id") ON DELETE SET NULL ("pour_id") ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "issues" ADD CONSTRAINT "issues_object_id_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "public"."objects"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "issues" ADD CONSTRAINT "issues_structure_fk" FOREIGN KEY ("object_id","structure_id") REFERENCES "public"."structures"("object_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "issues" ADD CONSTRAINT "issues_pour_fk" FOREIGN KEY ("object_id","pour_id") REFERENCES "public"."pours"("object_id","id") ON DELETE SET NULL ("pour_id") ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "norms" ADD CONSTRAINT "norms_object_id_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "public"."objects"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "norms" ADD CONSTRAINT "norms_structure_fk" FOREIGN KEY ("object_id","structure_id") REFERENCES "public"."structures"("object_id","id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "pours" ADD CONSTRAINT "pours_object_id_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "public"."objects"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "pours" ADD CONSTRAINT "pours_structure_fk" FOREIGN KEY ("object_id","structure_id") REFERENCES "public"."structures"("object_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_object_id_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "public"."objects"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "structures" ADD CONSTRAINT "structures_object_id_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "public"."objects"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "structures" ADD CONSTRAINT "structures_parent_fk" FOREIGN KEY ("object_id","parent_id") REFERENCES "public"."structures"("object_id","id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "structures" ADD CONSTRAINT "structures_tier_fk" FOREIGN KEY ("object_id","tier_id") REFERENCES "public"."tiers"("object_id","id") ON DELETE SET NULL ("tier_id") ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "structures" ADD CONSTRAINT "structures_node_fk" FOREIGN KEY ("object_id","node_id") REFERENCES "public"."structure_nodes"("object_id","id") ON DELETE SET NULL ("node_id") ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tiers" ADD CONSTRAINT "tiers_object_id_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "public"."objects"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tiers" ADD CONSTRAINT "tiers_node_fk" FOREIGN KEY ("object_id","node_id") REFERENCES "public"."structure_nodes"("object_id","id") ON DELETE SET NULL ("node_id") ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "baselines_object_idx" ON "baselines" USING btree ("object_id");
--> statement-breakpoint
CREATE INDEX "closings_object_idx" ON "closings" USING btree ("object_id");
--> statement-breakpoint
CREATE INDEX "deliveries_object_idx" ON "deliveries" USING btree ("object_id");
--> statement-breakpoint
CREATE INDEX "issues_object_idx" ON "issues" USING btree ("object_id");
--> statement-breakpoint
CREATE INDEX "norms_object_idx" ON "norms" USING btree ("object_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "prices_material_layer_revision_key" ON "prices" USING btree ("object_id","material_id","layer","revision");
--> statement-breakpoint
CREATE UNIQUE INDEX "structures_code_key" ON "structures" USING btree ("object_id","code");
--> statement-breakpoint
CREATE UNIQUE INDEX "tiers_code_key" ON "tiers" USING btree ("object_id","code");
