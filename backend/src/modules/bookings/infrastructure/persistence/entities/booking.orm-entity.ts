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
import { BookingStatus, CancelledByRole } from '../../../domain/enums';

@Entity('bookings')
@Index(['status', 'createdAt'])
export class BookingOrmEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id: number;

  @Index()
  @Column({ name: 'customer_id', type: 'integer', nullable: false })
  customerId: number;

  @Index()
  @Column({ name: 'schedule_id', type: 'integer', nullable: false })
  scheduleId: number;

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

  @Column({ name: 'cancelled_by_id', type: 'integer', nullable: true })
  cancelledById: number | null;

  @Column({
    name: 'cancelled_by_role',
    type: 'enum',
    enum: CancelledByRole,
    enumName: 'cancelled_by_role',
    nullable: true,
  })
  cancelledByRole: CancelledByRole | null;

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
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({ name: 'customer_id' })
  customer: UserOrmEntity;

  @ManyToOne(() => ScheduleOrmEntity, (schedule) => schedule.bookings, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({ name: 'schedule_id' })
  schedule: ScheduleOrmEntity;

  @ManyToOne(() => UserOrmEntity, {
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
    nullable: true,
  })
  @JoinColumn({ name: 'cancelled_by_id' })
  cancelledBy?: UserOrmEntity | null;
}
