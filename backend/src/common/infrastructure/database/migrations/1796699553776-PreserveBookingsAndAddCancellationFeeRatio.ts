import { MigrationInterface, QueryRunner } from 'typeorm';

export class PreserveBookingsAndAddCancellationFeeRatio1796699553776
  implements MigrationInterface
{
  name = 'PreserveBookingsAndAddCancellationFeeRatio1796699553776';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "FK_bookings_customer_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "FK_bookings_schedule_id"`,
    );

    await queryRunner.query(
      `ALTER TABLE "bookings" ALTER COLUMN "customer_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ALTER COLUMN "schedule_id" DROP NOT NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE "bookings" ADD "customer_email_snapshot" character varying(255)`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD "service_name_snapshot" character varying(150)`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD "provider_name_snapshot" character varying(150)`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD "schedule_date_snapshot" date`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD "cancellation_fee_ratio" numeric(5,4) NOT NULL DEFAULT 0`,
    );

    await queryRunner.query(`
      UPDATE "bookings" b
      SET
        "customer_email_snapshot" = COALESCE(src."customer_email", ''),
        "service_name_snapshot" = COALESCE(src."service_name", ''),
        "provider_name_snapshot" = COALESCE(src."provider_name", ''),
        "schedule_date_snapshot" = COALESCE(
          src."schedule_date",
          (b."created_at" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
        )
      FROM (
        SELECT
          b2."id" AS "booking_id",
          u."email" AS "customer_email",
          srv."name" AS "service_name",
          p."name" AS "provider_name",
          s."date" AS "schedule_date"
        FROM "bookings" b2
        LEFT JOIN "users" u ON u."id" = b2."customer_id"
        LEFT JOIN "schedules" s ON s."id" = b2."schedule_id"
        LEFT JOIN "services" srv ON srv."id" = s."service_id"
        LEFT JOIN "providers" p ON p."id" = srv."provider_id"
      ) src
      WHERE b."id" = src."booking_id"
    `);

    await queryRunner.query(`
      UPDATE "bookings"
      SET "cancellation_fee_ratio" = 0.1
      WHERE "status" = 'CANCELLED'
        AND "processed_by_id" IS NOT NULL
        AND "processed_by_id" = "customer_id"
        AND "confirmed_at" IS NOT NULL
    `);

    await queryRunner.query(
      `ALTER TABLE "bookings" ALTER COLUMN "customer_email_snapshot" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ALTER COLUMN "service_name_snapshot" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ALTER COLUMN "provider_name_snapshot" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ALTER COLUMN "schedule_date_snapshot" SET NOT NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_bookings_customer_id" FOREIGN KEY ("customer_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_bookings_schedule_id" FOREIGN KEY ("schedule_id") REFERENCES "schedules"("id") ON DELETE SET NULL ON UPDATE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "FK_bookings_schedule_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "FK_bookings_customer_id"`,
    );

    await queryRunner.query(
      `DELETE FROM "bookings" WHERE "customer_id" IS NULL OR "schedule_id" IS NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE "bookings" ALTER COLUMN "schedule_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ALTER COLUMN "customer_id" SET NOT NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_bookings_customer_id" FOREIGN KEY ("customer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_bookings_schedule_id" FOREIGN KEY ("schedule_id") REFERENCES "schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );

    await queryRunner.query(
      `ALTER TABLE "bookings" DROP COLUMN IF EXISTS "cancellation_fee_ratio"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP COLUMN IF EXISTS "schedule_date_snapshot"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP COLUMN IF EXISTS "provider_name_snapshot"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP COLUMN IF EXISTS "service_name_snapshot"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP COLUMN IF EXISTS "customer_email_snapshot"`,
    );
  }
}
