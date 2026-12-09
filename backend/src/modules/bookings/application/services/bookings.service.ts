import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hasScheduleStarted } from '../../../../common';
import {
  BookingRepository,
  FindAllBookingsOptions,
} from '../../domain/repositories/booking.repository.port';
import { Schedule } from '../../../schedules/domain/entities/schedule.entity';
import { Booking } from '../../domain/entities/booking.entity';
import { BookingStatus } from '../../domain/enums';
import { UserRole } from '../../../users/domain/enums/user-role.enum';
import {
  CancelBookingDto,
  ConfirmBookingDto,
  CreateBookingDto,
  RejectBookingDto,
} from '../dto';
import { SchedulesService } from '../../../schedules/application/services/schedules.service';
import type { SchedulesService as SchedulesServiceRef } from '../../../schedules/application/services/schedules.service';

export interface CurrentUserSession {
  id?: number | null;
  role: UserRole;
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly bookingRepository: BookingRepository,
    @Inject(forwardRef(() => SchedulesService))
    private readonly scheduleService: SchedulesServiceRef,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Đặt lịch dịch vụ mới (UC-08, BR-02).
   * - Kiểm tra số lượng đặt >= 1.
   * - Kiểm tra tồn tại lịch hẹn.
   * - Kiểm tra số chỗ còn trống (availableSlots = totalSlots - bookedSlots).
   * - Snapshot đơn giá dịch vụ niêm yết và 4 thông tin ngữ cảnh tối thiểu tại thời điểm đặt.
   * - Tạo booking ở trạng thái PENDING.
   */
  async create(
    customerId: number,
    dto: CreateBookingDto,
    customerEmail: string
  ): Promise<Booking> {
    if (dto.quantity < 1) {
      throw new BadRequestException('Số lượng đặt phải lớn hơn hoặc bằng 1');
    }

    const schedule = await this.scheduleService.findById(dto.scheduleId);
    if (!schedule) {
      throw new NotFoundException('Không tìm thấy khung giờ lịch hẹn');
    }

    this.ensureScheduleNotStarted(
      schedule,
      'Không thể đặt booking cho lịch hẹn đã bắt đầu hoặc đã kết thúc',
    );

    const bookedSlots =
      await this.bookingRepository.countBookedSlotsByScheduleId(dto.scheduleId);
    const availableSlots = Math.max(0, schedule.totalSlots - bookedSlots);

    if (dto.quantity > availableSlots) {
      throw new ConflictException(
        'Số chỗ trống không đủ đáp ứng số lượng yêu cầu đặt chỗ',
      );
    }

    const unitPriceSnapshot = schedule.service?.price ?? 0;

    return await this.bookingRepository.create({
      customerId,
      scheduleId: dto.scheduleId,
      quantity: dto.quantity,
      unitPriceSnapshot,
      customerEmailSnapshot: customerEmail ?? '',
      serviceNameSnapshot: schedule.service?.name ?? '',
      providerNameSnapshot: schedule.service?.provider?.name ?? '',
      scheduleDateSnapshot: schedule.date,
      cancellationFeeRatio: 0,
      status: BookingStatus.PENDING,
    });
  }

  /**
   * Lấy danh sách booking của khách hàng hiện tại (UC-09).
   */
  async findMyBookings(
    customerId: number,
    page: number = 1,
    limit: number = 10,
    status?: BookingStatus,
  ): Promise<[Booking[], number]> {
    const validPage = Math.max(1, page);
    const validLimit = Math.max(1, Math.min(100, limit));
    return await this.bookingRepository.findByCustomerId(
      customerId,
      validPage,
      validLimit,
      status,
    );
  }

  /**
   * Quản lý toàn bộ booking hệ thống (Staff / Admin) (UC-09).
   */
  async findAll(
    options: FindAllBookingsOptions = {},
  ): Promise<[Booking[], number]> {
    return await this.bookingRepository.findAll(options);
  }

  /**
   * Xem chi tiết booking, kiểm tra phân quyền tránh IDOR (UC-09).
   */
  async findById(
    id: number,
    currentUser: CurrentUserSession,
  ): Promise<Booking> {
    const booking = await this.bookingRepository.findById(id);
    if (!booking) {
      throw new NotFoundException('Không tìm thấy mã booking');
    }

    if (
      currentUser.role === UserRole.CUSTOMER &&
      booking.customerId !== currentUser.id
    ) {
      throw new ForbiddenException('Bạn không có quyền truy cập booking này');
    }

    return booking;
  }

  /**
   * Nhân viên xác nhận duyệt booking đang PENDING (UC-10, BR-02).
   */
  async confirm(
    id: number,
    processedById: number | null,
    dto: ConfirmBookingDto,
  ): Promise<Booking> {
    const booking = await this.bookingRepository.findById(id);
    if (!booking) {
      throw new NotFoundException('Không tìm thấy booking');
    }

    if (booking.status !== BookingStatus.PENDING) {
      throw new ConflictException(
        'Booking hiện tại không ở trạng thái PENDING',
      );
    }

    await this.ensureBookingScheduleNotStarted(
      booking,
      'Không thể xác nhận booking cho lịch hẹn đã hoặc đang diễn ra',
    );

    const updated = await this.bookingRepository.update(id, {
      status: BookingStatus.CONFIRMED,
      confirmedAt: new Date(),
      processedById,
      sideNote: dto.sideNote ?? booking.sideNote,
    });

    return updated!;
  }

  /**
   * Nhân viên từ chối booking đang PENDING (UC-10, BR-02).
   * Tự động giải phóng chỗ trống vì status chuyển sang REJECTED.
   */
  async reject(
    id: number,
    processedById: number | null,
    dto: RejectBookingDto,
  ): Promise<Booking> {
    const booking = await this.bookingRepository.findById(id);
    if (!booking) {
      throw new NotFoundException('Không tìm thấy booking');
    }

    if (booking.status !== BookingStatus.PENDING) {
      throw new ConflictException(
        'Booking không ở trạng thái PENDING',
      );
    }

    await this.ensureBookingScheduleNotStarted(
      booking,
      'Không thể từ chối booking cho lịch hẹn đã hoặc đang diễn ra',
    );

    const updated = await this.bookingRepository.update(id, {
      status: BookingStatus.REJECTED,
      rejectedAt: new Date(),
      processedById,
      sideNote: dto.reason,
    });

    return updated!;
  }

  /**
   * Hủy booking (Customer / Staff / Admin) (UC-11, BR-02, BR-03).
   * - Chỉ cho phép hủy khi đang PENDING hoặc CONFIRMED.
   * - Customer chỉ được hủy booking của chính mình.
   * - Ghi nhận ID người cuối cùng thực hiện thao tác xử lý booking.
   */
  async cancel(
    id: number,
    currentUser: CurrentUserSession,
    dto: CancelBookingDto,
  ): Promise<Booking> {
    const booking = await this.bookingRepository.findById(id);
    if (!booking) {
      throw new NotFoundException('Không tìm thấy mã booking');
    }

    if (
      booking.status !== BookingStatus.PENDING &&
      booking.status !== BookingStatus.CONFIRMED
    ) {
      throw new ConflictException('Booking ở trạng thái không được phép hủy');
    }

    if (
      currentUser.role === UserRole.CUSTOMER &&
      booking.customerId !== currentUser.id
    ) {
      throw new ForbiddenException(
        'Khách hàng không thể hủy booking của người khác',
      );
    }

    await this.ensureBookingScheduleNotStarted(
      booking,
      'Không thể hủy booking cho lịch hẹn đã hoặc đang diễn ra',
    );

    const configuredRatio =
      this.configService.get<number>('app.cancellationFeeRatio') ?? 0.1;
    const cancellationFeeRatio =
      currentUser.role === UserRole.CUSTOMER &&
      booking.status === BookingStatus.CONFIRMED
        ? configuredRatio
        : 0;

    const updated = await this.bookingRepository.update(id, {
      status: BookingStatus.CANCELLED,
      cancelledAt: new Date(),
      processedById: currentUser.id ?? null,
      sideNote: dto.reason,
      cancellationFeeRatio,
    });

    return updated!;
  }

  /**
   * Cập nhật đồng bộ các booking liên quan (PENDING -> REJECTED, CONFIRMED tương lai -> CANCELLED)
   * trước khi bản ghi cha bị xóa và kích hoạt ON DELETE SET NULL (BR-04).
   */
  async updateOnForeignKeySetNull(
    processedById: number | null,
    scope: {
      customerId?: number;
      scheduleId?: number;
      serviceId?: number;
      providerId?: number;
    },
  ): Promise<void> {
    await this.bookingRepository.updateOnForeignKeySetNull(
      processedById,
      scope.customerId,
      scope.scheduleId,
      scope.serviceId,
      scope.providerId,
    );
  }

  private async ensureBookingScheduleNotStarted(
    booking: Booking,
    message: string,
  ): Promise<void> {
    const schedule =
      booking.schedule ??
      (booking.scheduleId
        ? await this.scheduleService.findById(booking.scheduleId)
        : null);

    if (schedule) {
      this.ensureScheduleNotStarted(schedule, message);
    }
  }

  private ensureScheduleNotStarted(
    schedule: Pick<Schedule, 'date' | 'startTime'>,
    message: string,
  ): void {
    if (hasScheduleStarted(schedule.date, schedule.startTime)) {
      throw new BadRequestException(message);
    }
  }
}
