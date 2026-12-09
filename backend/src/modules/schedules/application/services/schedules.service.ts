import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { hasScheduleStarted } from '../../../../common';
import { BookingsService } from '../../../bookings/application/services/bookings.service';
import type { BookingsService as BookingsServiceRef } from '../../../bookings/application/services/bookings.service';
import { Schedule } from '../../domain/entities/schedule.entity';
import { ScheduleDetailDto } from '../../domain/dto';
import {
  ScheduleFindByIdUser,
  ScheduleRepository,
} from '../../domain/repositories/schedule.repository.port';
import { ServiceRepository } from '../../../services/domain/repositories/service.repository.port';
import { CreateScheduleDto, UpdateScheduleDto } from '../dto';

@Injectable()
export class SchedulesService {
  constructor(
    private readonly scheduleRepository: ScheduleRepository,
    private readonly serviceRepository: ServiceRepository,
    @Inject(forwardRef(() => BookingsService))
    private readonly bookingsService: BookingsServiceRef,
  ) {}

  /**
   * Tạo khung giờ lịch mới cho dịch vụ (UC-07, BR-02, BR-05).
   * - Kiểm tra sự tồn tại của dịch vụ liên kết.
   * - Chặn tạo lịch cho ngày trong quá khứ.
   * - Cho phép duration kéo dài xuyên nhiều ngày.
   * - Kiểm tra chống trùng/chồng lấn thời gian trên trục thời gian liên tục theo quy tắc BR-05.
   */
  async create(dto: CreateScheduleDto): Promise<ScheduleDetailDto> {
    const service = await this.serviceRepository.findById(dto.serviceId);
    if (!service) {
      throw new NotFoundException('Dịch vụ không tồn tại trong hệ thống');
    }

    if (dto.totalSlots <= 0) {
      throw new BadRequestException('Tổng số chỗ tối đa phải lớn hơn 0');
    }

    if (dto.duration <= 0) {
      throw new BadRequestException('Thời lượng phải lớn hơn 0');
    }

    if (hasScheduleStarted(dto.date, dto.startTime)) {
      throw new BadRequestException(
        'Không thể tạo lịch cho thời điểm trong quá khứ',
      );
    }

    // Thuật toán kiểm tra giao thoa/chồng lấn thời gian trên trục thời gian liên tục (BR-05)
    await this.validateNoTimeOverlap(
      dto.serviceId,
      dto.date,
      dto.startTime,
      dto.duration,
    );

    const schedule = await this.scheduleRepository.create(
      dto.serviceId,
      dto.date,
      dto.startTime,
      dto.duration,
      dto.totalSlots,
    );

    schedule.service = service;
    return schedule;
  }

  /**
   * Lấy danh sách lịch phân trang, hỗ trợ lọc theo serviceId, date, khoảng ngày fromDate - toDate (UC-07, BR-05, BR-06).
   */
  async findAll(
    page: number = 1,
    limit: number = 10,
    serviceId?: number,
    date?: string,
    fromDate?: string,
    toDate?: string,
  ): Promise<[Schedule[], number]> {
    return await this.scheduleRepository.findAll(
      page,
      limit,
      serviceId,
      date,
      fromDate,
      toDate,
    );
  }

  /**
   * Lấy toàn bộ lịch hẹn phục vụ biểu đồ Gantt theo danh sách serviceIds (1–10)
   * và khoảng thời gian [fromDate, toDate] tối đa 10 ngày (bao gồm cả 2 đầu), không phân trang (UC-07, BR-05, BR-06).
   */
  async findTimeline(
    serviceIds: number[],
    fromDate: string,
    toDate: string,
    customerId?: number,
  ): Promise<ScheduleDetailDto[]> {
    if (!Array.isArray(serviceIds) || serviceIds.length === 0) {
      throw new BadRequestException('Danh sách serviceIds không được để trống');
    }

    const uniqueServiceIds = Array.from(new Set(serviceIds));
    if (serviceIds.length > 10 || uniqueServiceIds.length > 10) {
      throw new BadRequestException('Chỉ được chọn tối đa 10 dịch vụ');
    }

    if (uniqueServiceIds.some((id) => !Number.isInteger(id) || id <= 0)) {
      throw new BadRequestException(
        'Mỗi phần tử trong serviceIds phải là số nguyên dương',
      );
    }

    const fromMs = this.parseStrictUtcDate(fromDate, 'fromDate');
    const toMs = this.parseStrictUtcDate(toDate, 'toDate');

    if (fromMs > toMs) {
      throw new BadRequestException('fromDate không được lớn hơn toDate');
    }

    const diffDays = (toMs - fromMs) / 86_400_000;
    if (diffDays > 9) {
      throw new BadRequestException(
        'Khoảng thời gian truy vấn tối đa là 10 ngày (bao gồm cả ngày bắt đầu và kết thúc)',
      );
    }

    return await this.scheduleRepository.findTimeline(
      uniqueServiceIds,
      fromDate,
      toDate,
      customerId,
    );
  }

  private parseStrictUtcDate(dateStr: string, fieldName: string): number {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      throw new BadRequestException(
        `${fieldName} phải có định dạng YYYY-MM-DD`,
      );
    }
    const ms = Date.parse(`${dateStr}T00:00:00.000Z`);
    if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== dateStr) {
      throw new BadRequestException(`${fieldName} không phải là ngày hợp lệ`);
    }
    return ms;
  }

  /**
   * Xem chi tiết một lịch hẹn theo ID (UC-07, BR-06).
   */
  async findById(
    id: number,
    user?: ScheduleFindByIdUser,
  ): Promise<ScheduleDetailDto> {
    const schedule = await this.scheduleRepository.findById(id, user);
    if (!schedule) {
      throw new NotFoundException(`Không tìm thấy lịch hẹn với ID ${id}`);
    }
    return schedule;
  }

  /**
   * Cập nhật thông tin lịch hẹn (UC-07, BR-02, BR-05).
   * - Kiểm tra tổng số chỗ mới không nhỏ hơn số chỗ đã đặt trước đó.
   * - Kiểm tra chống trùng/chồng lấn thời gian xuyên ngày nếu có cập nhật startTime hoặc duration.
   */
  async update(
    id: number,
    dto: UpdateScheduleDto,
    user?: ScheduleFindByIdUser,
  ): Promise<ScheduleDetailDto> {
    const existing = await this.findById(id);

    if (dto.totalSlots !== undefined) {
      if (dto.totalSlots <= 0) {
        throw new BadRequestException('Tổng số chỗ tối đa phải lớn hơn 0');
      }

      if (dto.totalSlots < existing.bookedSlots) {
        throw new BadRequestException(
          'Tổng số chỗ mới nhỏ hơn số chỗ đã đặt trước đó',
        );
      }
    }

    if (dto.duration !== undefined && dto.duration <= 0) {
      throw new BadRequestException('Thời lượng phải lớn hơn 0');
    }

    const newStartTime = dto.startTime ?? existing.startTime;
    const newDuration = dto.duration ?? existing.duration;

    if (dto.startTime !== undefined || dto.duration !== undefined) {
      await this.validateNoTimeOverlap(
        existing.serviceId,
        existing.date,
        newStartTime,
        newDuration,
        id,
      );
    }

    const updated = await this.scheduleRepository.update(
      id,
      dto.startTime,
      dto.duration,
      dto.totalSlots,
    );

    if (updated) {
      const reloaded = await this.scheduleRepository.findById(id, user);
      return reloaded ?? updated;
    }

    return updated!;
  }

  /**
   * Xóa lịch hẹn theo ID (UC-07, BR-04).
   */
  async delete(id: number, processedById: number | null = null): Promise<void> {
    await this.findById(id);
    await this.bookingsService.updateOnForeignKeySetNull(processedById, {
      scheduleId: id,
    });
    await this.scheduleRepository.delete(id);
  }

  /**
   * Thuật toán kiểm tra giao thoa/chồng lấn thời gian trên trục thời gian liên tục (BR-05):
   * Hai khoảng thời gian [S1, E1] và [S2, E2] chồng lấn khi: max(S1, S2) < min(E1, E2)
   * Áp dụng cho cả lịch trong cùng ngày lẫn các lịch kéo dài xuyên nhiều ngày.
   */
  private async validateNoTimeOverlap(
    serviceId: number,
    date: string,
    startTime: string,
    duration: number,
    excludeScheduleId?: number,
  ): Promise<void> {

    const targetStart = this.toTimestamp(date, startTime);
    const targetEnd = targetStart + duration * 3600000;

    // Định dạng yyyy-MM-dd HH:mm:ss khớp kiểu timestamp without time zone trong PostgreSQL
    const fromDateTime = new Date(targetStart)
      .toISOString()
      .slice(0, 19)
      .replace('T', ' ');
    const toDateTime = new Date(targetEnd)
      .toISOString()
      .slice(0, 19)
      .replace('T', ' ');

    const isOverlap = await this.scheduleRepository.isScheduleOverlap(
      serviceId,
      fromDateTime,
      toDateTime,
      excludeScheduleId,
    );

    if (isOverlap) {
      throw new ConflictException(
        'Khung giờ bị trùng hoặc chồng lấn với lịch khác của cùng dịch vụ (BR-05)',
      );
    }
  }

  /**
   * Chuyển đổi ngày và giờ sang mốc thời gian timestamp (ms) chuẩn UTC.
   */
  private toTimestamp(date: string, time: string): number {
    const normalizedTime = time.length === 5 ? `${time}:00` : time;
    return Date.parse(`${date}T${normalizedTime}Z`);
  }
}
