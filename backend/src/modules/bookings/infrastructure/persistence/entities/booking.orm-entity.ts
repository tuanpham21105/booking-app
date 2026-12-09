import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { UserOrmEntity } from '../../../../users/infrastructure/persistence/entities/user.orm-entity';
import { ScheduleOrmEntity } from '../../../../schedules/infrastructure/persistence/entities/schedule.orm-entity';
import { BookingStatus } from '../../../domain/enums';

@Entity('bookings')
@Index(['status', 'createdAt'])
export class BookingOrmEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id: number;

  @Index()
  @Column({ name: 'customer_id', type: 'integer', nullable: true })
  customerId: number | null;

  @Index()
  @Column({ name: 'schedule_id', type: 'integer', nullable: true })
  scheduleId: number | null;

  @Column({ name: 'quantity', type: 'integer', default: 1, nullable: false })
  quantity: number;

  @Column({
    name: 'unit_price_snapshot',
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: false,
    transformer: {
      to: (value: number) => value,
      from: (value: string | number) => (value !== null && value !== undefined ? Number(value) : 0),
    },
  })
  unitPriceSnapshot: number;

  @Column({
    name: 'customer_email_snapshot',
    type: 'varchar',
    length: 255,
    nullable: false,
  })
  customerEmailSnapshot: string;

  @Column({
    name: 'service_name_snapshot',
    type: 'varchar',
    length: 150,
    nullable: false,
  })
  serviceNameSnapshot: string;

  @Column({
    name: 'provider_name_snapshot',
    type: 'varchar',
    length: 150,
    nullable: false,
  })
  providerNameSnapshot: string;

  @Column({
    name: 'schedule_date_snapshot',
    type: 'date',
    nullable: false,
  })
  scheduleDateSnapshot: string;

  @Column({
    name: 'cancellation_fee_ratio',
    type: 'numeric',
    precision: 5,
    scale: 4,
    default: 0,
    nullable: false,
    transformer: {
      to: (value: number) => value,
      from: (value: string | number) => (value !== null && value !== undefined ? Number(value) : 0),
    },
  })
  cancellationFeeRatio: number;

  @Index()
  @Column({
    name: 'status',
    type: 'enum',
    enum: BookingStatus,
    enumName: 'booking_status',
    default: BookingStatus.PENDING,
    nullable: false,
  })
  status: BookingStatus;

  @Column({ name: 'side_note', type: 'text', nullable: true })
  sideNote: string | null;

  @Column({ name: 'processed_by_id', type: 'integer', nullable: true })
  processedById: number | null;

  @Column({ name: 'confirmed_at', type: 'timestamptz', nullable: true })
  confirmedAt: Date | null;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  @Column({ name: 'rejected_at', type: 'timestamptz', nullable: true })
  rejectedAt: Date | null;

  @Index()
  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  createdAt: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  updatedAt: Date;

  @ManyToOne(() => UserOrmEntity, (user) => user.bookings, {
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
    nullable: true,
  })
  @JoinColumn({ name: 'customer_id' })
  customer: UserOrmEntity | null;

  @ManyToOne(() => ScheduleOrmEntity, (schedule) => schedule.bookings, {
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
    nullable: true,
  })
  @JoinColumn({ name: 'schedule_id' })
  schedule: ScheduleOrmEntity | null;

  @ManyToOne(() => UserOrmEntity, {
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
    nullable: true,
  })
  @JoinColumn({ name: 'processed_by_id' })
  processedBy?: UserOrmEntity | null;
}
