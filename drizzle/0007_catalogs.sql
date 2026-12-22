CREATE TABLE "units" (
	"code" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"okei" text
);
--> statement-breakpoint
CREATE TABLE "work_types" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"unit" text NOT NULL,
	"external_code" text,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
-- Код ОКЕИ — из классификатора; единиц, которых здесь нет, добавляют на экране «Справочники».
INSERT INTO "units" ("code", "name", "okei") VALUES
  ('м3', 'кубический метр', '113'),
  ('т', 'тонна', '168'),
  ('кг', 'килограмм', '166'),
  ('м', 'метр', '006'),
  ('м2', 'квадратный метр', '055'),
  ('л', 'литр', '112'),
  ('шт', 'штука', '796'),
  ('компл', 'комплект', '839');--> statement-breakpoint
INSERT INTO "work_types" ("name", "unit") VALUES
  ('Устройство бетонной подготовки', 'м3'),
  ('Установка опалубки', 'м2'),
  ('Армирование', 'т'),
  ('Бетонирование', 'м3');--> statement-breakpoint
ALTER TABLE "materials" DROP CONSTRAINT "materials_kind_check";--> statement-breakpoint
ALTER TABLE "deliveries" ADD COLUMN "supplier_id" integer;--> statement-breakpoint
ALTER TABLE "materials" ADD COLUMN "external_code" text;--> statement-breakpoint
ALTER TABLE "materials" ADD COLUMN "is_active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "external_code" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "is_active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "work_types" ADD CONSTRAINT "work_types_unit_units_code_fk" FOREIGN KEY ("unit") REFERENCES "public"."units"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "units_okei_key" ON "units" USING btree ("okei");--> statement-breakpoint
CREATE UNIQUE INDEX "work_types_name_key" ON "work_types" USING btree ("name");--> statement-breakpoint
CREATE UNIQUE INDEX "work_types_external_code_key" ON "work_types" USING btree ("external_code");--> statement-breakpoint
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_supplier_id_organizations_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "materials" ADD CONSTRAINT "materials_unit_units_code_fk" FOREIGN KEY ("unit") REFERENCES "public"."units"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "materials_external_code_key" ON "materials" USING btree ("external_code");--> statement-breakpoint
CREATE UNIQUE INDEX "organizations_external_code_key" ON "organizations" USING btree ("external_code");--> statement-breakpoint
-- Поставщик был строкой: одинаковые названия становятся одной организацией.
INSERT INTO "organizations" ("name")
  SELECT DISTINCT btrim(d."supplier") FROM "deliveries" d
  WHERE btrim(d."supplier") <> '' AND NOT EXISTS (SELECT 1 FROM "organizations" o WHERE o."name" = btrim(d."supplier"));--> statement-breakpoint
UPDATE "deliveries" d SET "supplier_id" = (SELECT min(o."id") FROM "organizations" o WHERE o."name" = btrim(d."supplier"))
  WHERE btrim(d."supplier") <> '';--> statement-breakpoint
ALTER TABLE "deliveries" DROP COLUMN "supplier";--> statement-breakpoint
ALTER TABLE "materials" ADD CONSTRAINT "materials_kind_check" CHECK ("materials"."kind" in ('concrete','rebar','other'));--> statement-breakpoint
-- Справочники видят все, кто видит приход, кроме прораба; правят те, кто его вводит или ведёт базы сравнения.
UPDATE "roles" SET "view_sections" = array_append("view_sections", 'catalog')
  WHERE 'deliveries' = ANY("view_sections") AND "code" <> 'foreman';--> statement-breakpoint
UPDATE "roles" SET "write_sections" = array_append("write_sections", 'catalog')
  WHERE 'catalog' = ANY("view_sections") AND ('deliveries' = ANY("write_sections") OR 'baselines' = ANY("write_sections"));
