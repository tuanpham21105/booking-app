import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRefreshTokensTables1796500000000 implements MigrationInterface {
  name = 'CreateRefreshTokensTables1796500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "refresh_token_families" (
        "family_id" character varying(64) NOT NULL,
        "user_id" integer NOT NULL,
        "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "revoked_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_refresh_token_families_family_id" PRIMARY KEY ("family_id"),
        CONSTRAINT "FK_refresh_token_families_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_refresh_token_families_user_id" ON "refresh_token_families" ("user_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_refresh_token_families_expires_at" ON "refresh_token_families" ("expires_at")`);

    await queryRunner.query(`
      CREATE TABLE "refresh_tokens" (
        "id" character varying(64) NOT NULL,
        "family_id" character varying(64) NOT NULL,
        "user_id" integer NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "family_expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "used_at" TIMESTAMP WITH TIME ZONE,
        "claims" jsonb,
        CONSTRAINT "PK_refresh_tokens_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_refresh_tokens_family_id" FOREIGN KEY ("family_id") REFERENCES "refresh_token_families"("family_id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_refresh_tokens_family_id" ON "refresh_tokens" ("family_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_refresh_tokens_user_id" ON "refresh_tokens" ("user_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_refresh_tokens_expires_at" ON "refresh_tokens" ("expires_at")`);
    await queryRunner.query(`CREATE INDEX "IDX_refresh_tokens_family_expires_at" ON "refresh_tokens" ("family_expires_at")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_refresh_tokens_family_expires_at"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_refresh_tokens_expires_at"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_refresh_tokens_user_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_refresh_tokens_family_id"`);
    await queryRunner.query(`DROP TABLE "refresh_tokens"`);

    await queryRunner.query(`DROP INDEX "public"."IDX_refresh_token_families_expires_at"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_refresh_token_families_user_id"`);
    await queryRunner.query(`DROP TABLE "refresh_token_families"`);
  }
}
