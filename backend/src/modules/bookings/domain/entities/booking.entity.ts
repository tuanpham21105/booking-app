import type { User } from '../../../users/domain/entities/user.entity';
import type { Schedule } from '../../../schedules/domain/entities/schedule.entity';
import { BookingStatus } from '../enums/booking-status.enum';

/**
 * Domain Booking Entity thiết kế bằng TypeScript thuần,
 * độc lập hoàn toàn với framework và thư viện cơ sở dữ liệu.
 */
export class Booking {
  id?: number;
  customerId: number | null;
  scheduleId: number | null;
  quantity: number;
  unitPriceSnapshot: number;
  customerEmailSnapshot: string;
  serviceNameSnapshot: string;
  providerNameSnapshot: string;
  scheduleDateSnapshot: string;
  cancellationFeeRatio: number;
  status: BookingStatus;
  sideNote?: string | null;
  processedById?: number | null;
  confirmedAt?: Date | null;
  cancelledAt?: Date | null;
  rejectedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;

  customer?: User;
  schedule?: Schedule;
  processedBy?: User;

  constructor(
    customerId: number | null,
    scheduleId: number | null,
    quantity: number,
    unitPriceSnapshot: number,
    status: BookingStatus = BookingStatus.PENDING,
    sideNote?: string | null,
    processedById?: number | null,
    confirmedAt?: Date | null,
    cancelledAt?: Date | null,
    rejectedAt?: Date | null,
    id?: number,
    createdAt?: Date,
    updatedAt?: Date,
    customer?: User,
    schedule?: Schedule,
    processedBy?: User,
    customerEmailSnapshot: string = '',
    serviceNameSnapshot: string = '',
    providerNameSnapshot: string = '',
    scheduleDateSnapshot: string = '',
    cancellationFeeRatio: number = 0,
  ) {
    this.customerId = customerId;
    this.scheduleId = scheduleId;
    this.quantity = quantity;
    this.unitPriceSnapshot = unitPriceSnapshot;
    this.status = status;
    this.sideNote = sideNote;
    this.processedById = processedById;
    this.confirmedAt = confirmedAt;
    this.cancelledAt = cancelledAt;
    this.rejectedAt = rejectedAt;
    this.id = id;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
    this.customer = customer;
    this.schedule = schedule;
    this.processedBy = processedBy;
    this.customerEmailSnapshot = customerEmailSnapshot;
    this.serviceNameSnapshot = serviceNameSnapshot;
    this.providerNameSnapshot = providerNameSnapshot;
    this.scheduleDateSnapshot = scheduleDateSnapshot;
    this.cancellationFeeRatio = cancellationFeeRatio;
  }

  get totalPrice(): number {
    return Number(this.unitPriceSnapshot) * this.quantity;
  }

  get cancellationFee(): number {
    if (
      this.status === BookingStatus.CANCELLED &&
      this.processedById != null &&
      this.processedById === this.customerId &&
      this.confirmedAt
    ) {
      return Math.round(this.totalPrice * 0.1 * 100) / 100;
    }
    return 0;
  }
}
