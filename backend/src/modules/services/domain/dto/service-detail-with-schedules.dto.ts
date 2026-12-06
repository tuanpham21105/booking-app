import { Provider } from '../../../providers/domain/entities/provider.entity';
import { Schedule } from '../../../schedules/domain/entities/schedule.entity';
import { Service } from '../entities/service.entity';

/**
 * Domain DTO biểu diễn thông tin lịch hẹn kèm tổng số chỗ đã đặt.
 */
export class ScheduleWithBookedSlots extends Schedule {
  bookedSlots: number;

  constructor(
    serviceId: number,
    date: string,
    startTime: string,
    duration: number,
    totalSlots: number,
    bookedSlots: number,
    id?: number,
    createdAt?: Date,
    updatedAt?: Date,
  ) {
    super(
      serviceId,
      date,
      startTime,
      duration,
      totalSlots,
      id,
      createdAt,
      updatedAt,
    );
    this.bookedSlots = bookedSlots;
  }
}

/**
 * Domain DTO biểu diễn đầy đủ thông tin Service kèm danh sách Schedule có thêm bookedSlots.
 */
export class ServiceDetailDto extends Service {
  declare schedules?: ScheduleWithBookedSlots[];

  constructor(
    providerId: number,
    name: string,
    price: number,
    description?: string | null,
    id?: number,
    createdAt?: Date,
    updatedAt?: Date,
    provider?: Provider,
    schedules?: ScheduleWithBookedSlots[],
  ) {
    super(
      providerId,
      name,
      price,
      description,
      id,
      createdAt,
      updatedAt,
      provider,
      schedules,
    );
    this.schedules = schedules;
  }
}
