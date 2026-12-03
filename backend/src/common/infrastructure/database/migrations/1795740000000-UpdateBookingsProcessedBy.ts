import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateBookingsProcessedBy1795740000000
  implements MigrationInterface
{
  name = 'UpdateBookingsProcessedBy1795740000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "FK_bookings_cancelled_by_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" RENAME COLUMN "cancelled_by_id" TO "processed_by_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_bookings_processed_by_id" FOREIGN KEY ("processed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP COLUMN IF EXISTS "cancelled_by_role"`,
    );
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."cancelled_by_role"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."cancelled_by_role" AS ENUM('CUSTOMER', 'STAFF')`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD "cancelled_by_role" "public"."cancelled_by_role"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "FK_bookings_processed_by_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" RENAME COLUMN "processed_by_id" TO "cancelled_by_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_bookings_cancelled_by_id" FOREIGN KEY ("cancelled_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE`,
    );
  }
}
