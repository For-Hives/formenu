import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "users" ADD COLUMN "email_en_attente" varchar;
  ALTER TABLE "users" ADD COLUMN "email_en_attente_jeton" varchar;
  ALTER TABLE "users" ADD COLUMN "email_en_attente_expiration" timestamp(3) with time zone;
  CREATE INDEX "users_email_en_attente_jeton_idx" ON "users" USING btree ("email_en_attente_jeton");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "users_email_en_attente_jeton_idx";
  ALTER TABLE "users" DROP COLUMN "email_en_attente";
  ALTER TABLE "users" DROP COLUMN "email_en_attente_jeton";
  ALTER TABLE "users" DROP COLUMN "email_en_attente_expiration";`)
}
