import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "companies" ADD COLUMN "liste_publique" boolean DEFAULT false;
  CREATE INDEX "companies_liste_publique_idx" ON "companies" USING btree ("liste_publique");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "companies_liste_publique_idx";
  ALTER TABLE "companies" DROP COLUMN "liste_publique";`)
}
