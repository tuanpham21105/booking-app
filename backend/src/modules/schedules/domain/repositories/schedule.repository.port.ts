import { UserRole } from '../../../users/domain/enums/user-role.enum';
import { ScheduleDetailDto } from '../dto';
import { Schedule } from '../entities/schedule.entity';

export interface ScheduleFindByIdUser {
  id?: number | null;
  role: UserRole;
}

/**
 * Port trừu tượng định nghĩa các hành vi thao tác dữ liệu của Schedule Entity.
 * Tầng Application chỉ phụ thuộc vào Port này, tuân thủ nguyên tắc Dependency Inversion (DIP).
 */
export abstract class ScheduleRepository {
  abstract findById(
    id: number,
    user?: ScheduleFindByIdUser,
  ): Promise<ScheduleDetailDto | null>;
  abstract findAll(
    page?: number,
    limit?: number,
    serviceId?: number,
    date?: string,
    fromDate?: string,
    toDate?: string,
  ): Promise<[Schedule[], number]>;
  abstract findTimeline(
    serviceIds: number[],
    fromDate: string,
    toDate: string,
    customerId?: number,
  ): Promise<ScheduleDetailDto[]>;
  abstract create(
    serviceId: number,
    date: string,
    startTime: string,
    duration: number,
    totalSlots: number,
  ): Promise<ScheduleDetailDto>;
  abstract update(
    id: number,
    startTime?: string,
    duration?: number,
    totalSlots?: number,
  ): Promise<ScheduleDetailDto | null>;
  abstract delete(id: number): Promise<boolean>;  
  abstract isScheduleOverlap(
    serviceId: number,
    fromDateTime: string,
    toDateTime: string,
    excludeScheduleId?: number | undefined,
  ): Promise<boolean>
}
