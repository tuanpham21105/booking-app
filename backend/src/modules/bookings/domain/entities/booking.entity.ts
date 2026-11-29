import type { User } from '../../../users/domain/entities/user.entity';
import type { Schedule } from '../../../schedules/domain/entities/schedule.entity';
import { BookingStatus } from '../enums/booking-status.enum';
import { CancelledByRole } from '../enums/cancelled-by-role.enum';

/**
 * Domain Booking Entity thiết kế bằng TypeScript thuần,
 * độc lập hoàn toàn với framework và thư viện cơ sở dữ liệu.
 */
export class Booking {
  id?: number;
  customerId: number;
  scheduleId: number;
  quantity: number;
  unitPriceSnapshot: number;
  status: BookingStatus;
  sideNote?: string | null;
  cancelledById?: number | null;
  cancelledByRole?: CancelledByRole | null;
  confirmedAt?: Date | null;
  cancelledAt?: Date | null;
  rejectedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;

  customer?: User;
  schedule?: Schedule;
  cancelledBy?: User;

  constructor(
    customerId: number,
    scheduleId: number,
    quantity: number,
    unitPriceSnapshot: number,
    status: BookingStatus = BookingStatus.PENDING,
    sideNote?: string | null,
    cancelledById?: number | null,
    cancelledByRole?: CancelledByRole | null,
    confirmedAt?: Date | null,
    cancelledAt?: Date | null,
    rejectedAt?: Date | null,
    id?: number,
    createdAt?: Date,
    updatedAt?: Date,
    customer?: User,
    schedule?: Schedule,
    cancelledBy?: User,
  ) {
    this.customerId = customerId;
    this.scheduleId = scheduleId;
    this.quantity = quantity;
    this.unitPriceSnapshot = unitPriceSnapshot;
    this.status = status;
    this.sideNote = sideNote;
    this.cancelledById = cancelledById;
    this.cancelledByRole = cancelledByRole;
    this.confirmedAt = confirmedAt;
    this.cancelledAt = cancelledAt;
    this.rejectedAt = rejectedAt;
    this.id = id;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
    this.customer = customer;
    this.schedule = schedule;
    this.cancelledBy = cancelledBy;
  }

  get totalPrice(): number {
    return Number(this.unitPriceSnapshot) * this.quantity;
  }

  get cancellationFee(): number {
    if (
      this.status === BookingStatus.CANCELLED &&
      this.cancelledByRole === CancelledByRole.CUSTOMER &&
      this.confirmedAt
    ) {
      return Math.round(this.totalPrice * 0.1 * 100) / 100;
    }
    return 0;
  }
}
