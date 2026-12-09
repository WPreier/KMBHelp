CREATE TABLE "partner_ticket_ref" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "partner" text NOT NULL,
  "shop_ref" text NOT NULL,
  "ticket_id" uuid NOT NULL REFERENCES "ticket"("id"),
  "customer_number" text NOT NULL,
  "last_state" text DEFAULT 'offen' NOT NULL,
  "last_event_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "partner_ticket_ref_shop_ref_idx" ON "partner_ticket_ref" ("partner", "shop_ref");
--> statement-breakpoint
CREATE INDEX "partner_ticket_ref_ticket_idx" ON "partner_ticket_ref" ("ticket_id");
--> statement-breakpoint
CREATE INDEX "partner_ticket_ref_customer_idx" ON "partner_ticket_ref" ("partner", "customer_number");
--> statement-breakpoint
CREATE TABLE "partner_nonce" (
  "partner" text NOT NULL,
  "nonce" text NOT NULL,
  "seen_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "partner_nonce_partner_nonce_pk" PRIMARY KEY ("partner", "nonce")
);
--> statement-breakpoint
CREATE INDEX "partner_nonce_seen_idx" ON "partner_nonce" ("seen_at");
--> statement-breakpoint
CREATE TABLE "partner_outbox" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "partner" text NOT NULL,
  "ticket_id" uuid NOT NULL REFERENCES "ticket"("id"),
  "event" text NOT NULL,
  "payload" jsonb NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
  "delivered_at" timestamp with time zone,
  "last_error" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "partner_outbox_event" CHECK ("partner_outbox"."event" in ('ticket.status_geaendert', 'ticket.antwort', 'ticket.geschlossen', 'ticket.frist'))
);
--> statement-breakpoint
CREATE INDEX "partner_outbox_due_idx" ON "partner_outbox" ("delivered_at", "next_attempt_at");
--> statement-breakpoint
INSERT INTO "category" ("code", "group_code", "label_de", "label_en", "default_skill_code")
SELECT v.code, 'shop', v.label_de, v.label_en, 'procurement'
FROM (VALUES
  ('shop_admin_decision', 'Shop: Admin-Entscheidung', 'Shop: admin decision'),
  ('shop_order', 'Shop: Bestellung und Lieferant', 'Shop: order and supplier'),
  ('shop_customer', 'Shop: Kundenanfrage', 'Shop: customer request')
) AS v(code, label_de, label_en)
WHERE EXISTS (SELECT 1 FROM "skill" WHERE "code" = 'procurement')
ON CONFLICT ("code") DO NOTHING;
