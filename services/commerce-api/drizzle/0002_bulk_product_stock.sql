CREATE TABLE "product_stock" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"on_hand_grams" integer DEFAULT 0 NOT NULL,
	"reserved_grams" integer DEFAULT 0 NOT NULL,
	"low_stock_grams" integer DEFAULT 1000 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_stock_grams_valid" CHECK ("product_stock"."on_hand_grams" >= 0 and "product_stock"."reserved_grams" >= 0 and "product_stock"."reserved_grams" <= "product_stock"."on_hand_grams"),
	CONSTRAINT "product_stock_low_non_negative" CHECK ("product_stock"."low_stock_grams" >= 0)
);
--> statement-breakpoint
CREATE TABLE "stock_movements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"movement_type" "inventory_movement_type" NOT NULL,
	"grams_delta" integer NOT NULL,
	"reference_type" varchar(32),
	"reference_id" uuid,
	"reason" varchar(500),
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stock_movements_delta_non_zero" CHECK ("stock_movements"."grams_delta" <> 0)
);
--> statement-breakpoint
ALTER TABLE "product_stock" ADD CONSTRAINT "product_stock_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_created_by_admin_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "product_stock_product_idx" ON "product_stock" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "stock_movements_product_idx" ON "stock_movements" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "stock_movements_created_at_idx" ON "stock_movements" USING btree ("created_at");--> statement-breakpoint
-- Carry existing finished-pack stock over as grams (packs x pack weight).
INSERT INTO "product_stock" ("product_id", "on_hand_grams", "reserved_grams", "updated_at")
SELECT p."id",
       COALESCE(SUM(i."on_hand_quantity" * v."weight_grams"), 0),
       COALESCE(SUM(i."reserved_quantity" * v."weight_grams"), 0),
       now()
FROM "products" p
LEFT JOIN "product_variants" v ON v."product_id" = p."id"
LEFT JOIN "inventory" i ON i."variant_id" = v."id"
GROUP BY p."id";--> statement-breakpoint
INSERT INTO "stock_movements" ("product_id", "movement_type", "grams_delta", "reference_type", "reference_id", "reason", "created_by", "created_at")
SELECT v."product_id", m."movement_type", m."quantity_delta" * v."weight_grams", m."reference_type", m."reference_id",
       m."reason", m."created_by", m."created_at"
FROM "inventory_movements" m
JOIN "product_variants" v ON v."id" = m."variant_id";
