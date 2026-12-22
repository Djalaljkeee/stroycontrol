CREATE TABLE "ks6a_lines" (
	"id" serial PRIMARY KEY NOT NULL,
	"object_id" integer NOT NULL,
	"structure_id" integer NOT NULL,
	"role" text NOT NULL,
	"code" text NOT NULL,
	"marker" text,
	"material_id" integer,
	"revisions" text[],
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "ks6a_lines_key" UNIQUE NULLS NOT DISTINCT("object_id","structure_id","role","code","marker","revisions"),
	CONSTRAINT "ks6a_lines_role_check" CHECK ("ks6a_lines"."role" in ('work','supply')),
	CONSTRAINT "ks6a_lines_material_check" CHECK (("ks6a_lines"."role" = 'supply') = ("ks6a_lines"."material_id" is not null)),
	CONSTRAINT "ks6a_lines_revisions_check" CHECK (cardinality("ks6a_lines"."revisions") > 0)
);
--> statement-breakpoint
ALTER TABLE "ks6a_lines" ADD CONSTRAINT "ks6a_lines_object_id_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "public"."objects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ks6a_lines" ADD CONSTRAINT "ks6a_lines_material_id_materials_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."materials"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ks6a_lines" ADD CONSTRAINT "ks6a_lines_structure_fk" FOREIGN KEY ("object_id","structure_id") REFERENCES "public"."structures"("object_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Правила ЛПК — то, что было в data/mapping.json (workCodes, supply, revisions).
INSERT INTO "ks6a_lines" ("object_id","structure_id","role","code","marker","material_id","revisions","sort_order")
SELECT o."id", s."id", v.role, v.code, v.marker::text, m."id", v.revisions::text[], v.sort_order
FROM (VALUES
  ('1.1-prep', 'work', '1.1.6', NULL, NULL, NULL, 1),
  ('1.1-prep', 'supply', '1.1.7', NULL, 'CONCRETE_B7_5', NULL, 2),
  ('1.1-slab', 'work', '1.1.8', NULL, NULL, NULL, 3),
  ('1.1-slab', 'supply', '1.1.9', NULL, 'CONCRETE_B25', NULL, 4),
  ('1.1-slab', 'supply', '1.1.10', NULL, 'REBAR', NULL, 5),
  ('1.1-well', 'work', '1.1.14', NULL, NULL, ARRAY['ДС5'], 6),
  ('1.1-well', 'supply', '1.1.15', NULL, 'CONCRETE_B25', ARRAY['ДС5'], 7),
  ('1.1-well', 'supply', '1.1.16', NULL, 'REBAR', ARRAY['ДС5'], 8),
  ('3.1-prep', 'work', '3.1.8', NULL, NULL, NULL, 9),
  ('3.1-prep', 'supply', '3.1.9', NULL, 'CONCRETE_B7_5', NULL, 10),
  ('3.1-slab', 'work', '3.1.11', NULL, NULL, NULL, 11),
  ('3.1-slab', 'work', '3.1.12', NULL, NULL, NULL, 12),
  ('3.1-slab', 'supply', '3.1.13', NULL, 'CONCRETE_B30', NULL, 13),
  ('3.1-slab', 'supply', '3.1.13', NULL, 'CONCRETE_B25', ARRAY['ДС2'], 14),
  ('3.1-slab', 'supply', '3.1.14', NULL, 'REBAR', NULL, 15),
  ('3.2-columns', 'work', '3.2.1', NULL, NULL, NULL, 16),
  ('3.2-columns', 'supply', '3.2.2', NULL, 'CONCRETE_B30', NULL, 17),
  ('3.2-columns', 'supply', '3.2.3', NULL, 'REBAR', NULL, 18),
  ('3.2-floors', 'work', '3.2.4', NULL, NULL, NULL, 19),
  ('3.2-floors', 'supply', '3.2.5', NULL, 'CONCRETE_B30', NULL, 20),
  ('3.2-floors', 'supply', '3.2.6', NULL, 'REBAR', NULL, 21),
  ('3.2-walls', 'work', '3.2.7', NULL, NULL, ARRAY['ДС2','ДС3'], 22),
  ('3.2-walls', 'supply', '3.2.8', NULL, 'CONCRETE_B30', ARRAY['ДС2','ДС3'], 23),
  ('3.2-walls', 'supply', '3.2.9', NULL, 'REBAR', ARRAY['ДС2','ДС3'], 24),
  ('3.2-walls-kj0', 'work', '3.2.7', 'КЖ0', NULL, ARRAY['ДС5'], 25),
  ('3.2-walls-kj0', 'supply', '3.2.8', 'КЖ0', 'CONCRETE_B30', ARRAY['ДС5'], 26),
  ('3.2-walls-kj0', 'supply', '3.2.9', 'КЖ0', 'REBAR', ARRAY['ДС5'], 27),
  ('3.2-walls-kj1', 'work', '3.2.7', 'КЖ1', NULL, ARRAY['ДС5'], 28),
  ('3.2-walls-kj1', 'supply', '3.2.8', 'КЖ1', 'CONCRETE_B25', ARRAY['ДС5'], 29),
  ('3.2-walls-kj1', 'supply', '3.2.9', 'КЖ1', 'REBAR', ARRAY['ДС5'], 30),
  ('3.2-stairs', 'work', '3.2.10', NULL, NULL, NULL, 31),
  ('3.2-stairs', 'supply', '3.2.11', NULL, 'CONCRETE_B25', NULL, 32),
  ('3.2-stairs', 'supply', '3.2.12', NULL, 'REBAR', NULL, 33),
  ('3.3-prep', 'work', '3.3.1', NULL, NULL, NULL, 34),
  ('3.3-prep', 'supply', '3.3.2', NULL, 'CONCRETE_B7_5', NULL, 35),
  ('3.3-body', 'work', '3.3.3', NULL, NULL, NULL, 36),
  ('3.3-body', 'supply', '3.3.4', NULL, 'CONCRETE_B25', NULL, 37),
  ('3.3-body', 'supply', '3.3.5', NULL, 'REBAR', NULL, 38),
  ('4.2-screed', 'supply', '4.2.13', NULL, 'CONCRETE_B15', NULL, 39)
) AS v(structure, role, code, marker, material, revisions, sort_order)
JOIN "objects" o ON o."code" = 'lpk'
JOIN "structures" s ON s."object_id" = o."id" AND s."code" = v.structure
LEFT JOIN "materials" m ON m."code" = v.material
ORDER BY v.sort_order;
