import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateBookingsTable1795730000000 implements MigrationInterface {
  name = 'CreateBookingsTable1795730000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."booking_status" AS ENUM('PENDING', 'CONFIRMED', 'CANCELLED', 'REJECTED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."cancelled_by_role" AS ENUM('CUSTOMER', 'STAFF')`,
    );
    await queryRunner.query(
      `CREATE TABLE "bookings" (
        "id" SERIAL NOT NULL,
        "customer_id" integer NOT NULL,
        "schedule_id" integer NOT NULL,
        "quantity" integer NOT NULL DEFAULT 1,
        "unit_price_snapshot" numeric(12, 2) NOT NULL,
        "status" "public"."booking_status" NOT NULL DEFAULT 'PENDING',
        "side_note" text,
        "cancelled_by_id" integer,
        "cancelled_by_role" "public"."cancelled_by_role",
        "confirmed_at" TIMESTAMP WITH TIME ZONE,
        "cancelled_at" TIMESTAMP WITH TIME ZONE,
        "rejected_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_bookings_id" PRIMARY KEY ("id")
      )`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bookings_customer_id" ON "bookings" ("customer_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bookings_schedule_id" ON "bookings" ("schedule_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bookings_status" ON "bookings" ("status")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bookings_created_at" ON "bookings" ("created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bookings_status_created_at" ON "bookings" ("status", "created_at")`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_bookings_customer_id" FOREIGN KEY ("customer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_bookings_schedule_id" FOREIGN KEY ("schedule_id") REFERENCES "schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_bookings_cancelled_by_id" FOREIGN KEY ("cancelled_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT "FK_bookings_cancelled_by_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT "FK_bookings_schedule_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT "FK_bookings_customer_id"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_bookings_status_created_at"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_bookings_created_at"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_bookings_status"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_bookings_schedule_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_bookings_customer_id"`);
    await queryRunner.query(`DROP TABLE "bookings"`);
    await queryRunner.query(`DROP TYPE "public"."cancelled_by_role"`);
    await queryRunner.query(`DROP TYPE "public"."booking_status"`);
  }
}
