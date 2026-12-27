CREATE TABLE "collection_activity" (
	"owner" text NOT NULL,
	"work" text NOT NULL,
	"data" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "collection_activity_owner_work_pk" PRIMARY KEY("owner","work")
);
--> statement-breakpoint
CREATE TABLE "collection_edition" (
	"date" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "collection_work" (
	"id" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL
);
