import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  HttpStatus,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { SchedulesController } from './schedules.controller';
import { SchedulesService } from '../../application/services/schedules.service';
import { Schedule } from '../../domain/entities/schedule.entity';
import { ScheduleDetailDto } from '../../domain/dto';
import { Service } from '../../../services/domain/entities/service.entity';
import { Booking } from '../../../bookings/domain/entities/booking.entity';
import { BookingStatus } from '../../../bookings/domain/enums/booking-status.enum';
import { UserRole } from '../../../users/domain/enums/user-role.enum';
import { User } from '../../../users/domain/entities/user.entity';
import {
  CreateScheduleDto,
  ScheduleQueryDto,
  ScheduleTimelineQueryDto,
  UpdateScheduleDto,
} from '../dto';

class MockSchedulesService {
  schedules: Schedule[] = [];
  lastFindAllParams?: {
    page?: number;
    limit?: number;
    serviceId?: number;
    date?: string;
    fromDate?: string;
    toDate?: string;
  };
  lastFindTimelineParams?: {
    serviceIds: number[];
    fromDate: string;
    toDate: string;
    customerId?: number;
  };
  lastFindByIdParam?: number;
  lastFindByIdUser?: { id?: number | null; role: UserRole };
  lastCreateDto?: CreateScheduleDto;
  lastUpdateParam?: { id: number; dto: UpdateScheduleDto };
  lastDeleteParam?: number;

  async findAll(
    page: number = 1,
    limit: number = 10,
    serviceId?: number,
    date?: string,
    fromDate?: string,
    toDate?: string,
  ): Promise<[Schedule[], number]> {
    this.lastFindAllParams = { page, limit, serviceId, date, fromDate, toDate };
    return [this.schedules, this.schedules.length];
  }

  async findTimeline(
    serviceIds: number[],
    fromDate: string,
    toDate: string,
    customerId?: number,
  ): Promise<ScheduleDetailDto[]> {
    this.lastFindTimelineParams = { serviceIds, fromDate, toDate, customerId };
    return this.schedules.map((found) => {
      if (found instanceof ScheduleDetailDto) {
        return found;
      }
      return new ScheduleDetailDto(
        found.serviceId,
        found.date,
        found.startTime,
        found.duration,
        found.totalSlots,
        0,
        found.id,
        found.createdAt,
        found.updatedAt,
        found.service,
        found.bookings,
      );
    });
  }

  async findById(
    id: number,
    user?: { id?: number | null; role: UserRole },
  ): Promise<ScheduleDetailDto> {
    this.lastFindByIdParam = id;
    this.lastFindByIdUser = user;
    const found = this.schedules.find((s) => s.id === id);
    if (!found) {
      throw new NotFoundException(`Không tìm thấy lịch hẹn với ID ${id}`);
    }
    const rawBookings = found.bookings ?? [];
    let filteredBookings = [] as Booking[];
    if (user?.role === UserRole.STAFF || user?.role === UserRole.ADMIN) {
      filteredBookings = rawBookings.slice(0, 5);
    } else if (user?.role === UserRole.CUSTOMER && user.id != null) {
      filteredBookings = rawBookings
        .filter((b) => b.customerId === user.id)
        .slice(0, 1);
    }

    if (found instanceof ScheduleDetailDto) {
      return new ScheduleDetailDto(
        found.serviceId,
        found.date,
        found.startTime,
        found.duration,
        found.totalSlots,
        found.bookedSlots,
        found.id,
        found.createdAt,
        found.updatedAt,
        found.service,
        filteredBookings,
      );
    }
    return new ScheduleDetailDto(
      found.serviceId,
      found.date,
      found.startTime,
      found.duration,
      found.totalSlots,
      0,
      found.id,
      found.createdAt,
      found.updatedAt,
      found.service,
      filteredBookings,
    );
  }

  async create(dto: CreateScheduleDto): Promise<ScheduleDetailDto> {
    this.lastCreateDto = dto;
    const schedule = new ScheduleDetailDto(
      dto.serviceId,
      dto.date,
      dto.startTime,
      dto.duration,
      dto.totalSlots,
      0,
      this.schedules.length + 1,
      new Date(),
      new Date(),
      new Service(1, 'Sân cầu lông VIP', 100000, null, dto.serviceId),
      [],
    );
    this.schedules.push(schedule);
    return schedule;
  }

  async update(id: number, dto: UpdateScheduleDto): Promise<ScheduleDetailDto> {
    this.lastUpdateParam = { id, dto };
    const schedule = await this.findById(id);
    if (dto.startTime !== undefined) schedule.startTime = dto.startTime;
    if (dto.duration !== undefined) schedule.duration = dto.duration;
    if (dto.totalSlots !== undefined) schedule.totalSlots = dto.totalSlots;
    return schedule;
  }

  async delete(id: number): Promise<void> {
    this.lastDeleteParam = id;
    await this.findById(id);
    const idx = this.schedules.findIndex((s) => s.id === id);
    if (idx !== -1) {
      this.schedules.splice(idx, 1);
    }
  }
}

describe('SchedulesController', () => {
  let controller: SchedulesController;
  let mockService: MockSchedulesService;

  beforeEach(async () => {
    mockService = new MockSchedulesService();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [SchedulesController],
      providers: [
        {
          provide: SchedulesService,
          useValue: mockService,
        },
      ],
    }).compile();

    controller = module.get<SchedulesController>(SchedulesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('should return paginated schedules response', async () => {
      const schedule = new Schedule(
        1,
        '2026-11-28',
        '08:00:00',
        2,
        10,
        1,
        new Date(),
        new Date(),
        new Service(1, 'Sân VIP', 150000, null, 1),
      );
      mockService.schedules = [schedule];

      const query: ScheduleQueryDto = {
        page: 1,
        limit: 10,
        serviceId: 1,
        date: '2026-11-28',
      };

      const result = await controller.findAll(query);

      expect(result).toBeDefined();
      expect(result.data).toHaveLength(1);
      expect(result.data[0].id).toBe(1);
      expect(result.data[0].serviceName).toBe('Sân VIP');
      expect(result.data[0].bookedSlots).toBe(0);
      expect(result.data[0].availableSlots).toBe(10);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
    });

    it('should use default page and limit when not provided', async () => {
      const query: ScheduleQueryDto = {};
      await controller.findAll(query);

      expect(mockService.lastFindAllParams?.page).toBe(1);
      expect(mockService.lastFindAllParams?.limit).toBe(10);
    });
  });

  describe('findTimeline', () => {
    it('should return non-paginated timeline schedules (only customer gets max 1 booking; guest/staff/admin get empty bookings)', async () => {
      const customer1 = new User('C1', 'c1@gmail.com', 'hash', UserRole.CUSTOMER, true, 2);
      const customer2 = new User('C2', 'c2@gmail.com', 'hash', UserRole.CUSTOMER, true, 3);

      const booking1 = new Booking(2, 1, 2, 100000, BookingStatus.CONFIRMED, 's1', null, null, null, null, 101, new Date(), new Date(), customer1);
      const booking2 = new Booking(3, 1, 1, 100000, BookingStatus.PENDING, 's2', null, null, null, null, 102, new Date(), new Date(), customer2);

      const schedule = new ScheduleDetailDto(
        1,
        '2026-12-05',
        '08:00:00',
        2,
        10,
        3,
        1,
        new Date(),
        new Date(),
        new Service(1, 'Sân VIP', 150000, null, 1),
        [booking1, booking2],
      );
      mockService.schedules = [schedule];

      const query: ScheduleTimelineQueryDto = {
        serviceIds: [1, 2],
        fromDate: '2026-12-01',
        toDate: '2026-12-10',
      };

      // Guest
      const guestResult = await controller.findTimeline(query);
      expect(mockService.lastFindTimelineParams).toEqual({
        serviceIds: [1, 2],
        fromDate: '2026-12-01',
        toDate: '2026-12-10',
        customerId: undefined,
      });
      expect(guestResult.data).toHaveLength(1);
      expect(guestResult.data[0].bookedSlots).toBe(3);
      expect(guestResult.data[0].availableSlots).toBe(7);
      expect(guestResult.data[0].bookings).toEqual([]);

      // Staff -> không cần bookings trên /timeline, chỉ cần bookedSlots & availableSlots
      const staffResult = await controller.findTimeline(query, {
        id: 10,
        email: 'staff@gmail.com',
        role: UserRole.STAFF,
      });
      expect(mockService.lastFindTimelineParams?.customerId).toBeUndefined();
      expect(staffResult.data[0].bookedSlots).toBe(3);
      expect(staffResult.data[0].availableSlots).toBe(7);
      expect(staffResult.data[0].bookings).toEqual([]);

      // Admin -> không cần bookings trên /timeline
      const adminResult = await controller.findTimeline(query, {
        id: 1,
        email: 'admin@gmail.com',
        role: UserRole.ADMIN,
      });
      expect(mockService.lastFindTimelineParams?.customerId).toBeUndefined();
      expect(adminResult.data[0].bookings).toEqual([]);

      // Customer -> truyền customerId và nhận tối đa 1 booking của chính mình
      const customerResult = await controller.findTimeline(query, {
        id: 2,
        email: 'c1@gmail.com',
        role: UserRole.CUSTOMER,
      });
      expect(mockService.lastFindTimelineParams?.customerId).toBe(2);
      expect(customerResult.data[0].bookings).toHaveLength(1);
      expect(customerResult.data[0].bookings[0].id).toBe(101);
    });
  });

  describe('ScheduleTimelineQueryDto ValidationPipe', () => {
    const pipe = new ValidationPipe({ transform: true, whitelist: true });
    const metadata = { type: 'query' as const, metatype: ScheduleTimelineQueryDto };

    it('should transform comma-separated serviceIds into number array', async () => {
      const dto = (await pipe.transform(
        { serviceIds: '1, 2,3', fromDate: '2026-12-01', toDate: '2026-12-10' },
        metadata,
      )) as ScheduleTimelineQueryDto;

      expect(dto.serviceIds).toEqual([1, 2, 3]);
      expect(dto.fromDate).toBe('2026-12-01');
      expect(dto.toDate).toBe('2026-12-10');
    });

    it('should transform repeated query param serviceIds array into number array', async () => {
      const dto = (await pipe.transform(
        { serviceIds: ['4', '5'], fromDate: '2026-12-01', toDate: '2026-12-10' },
        metadata,
      )) as ScheduleTimelineQueryDto;

      expect(dto.serviceIds).toEqual([4, 5]);
    });

    it('should reject missing serviceIds, empty string, non-numeric ID, or > 10 IDs', async () => {
      await expect(
        pipe.transform({ fromDate: '2026-12-01', toDate: '2026-12-10' }, metadata),
      ).rejects.toThrow(BadRequestException);

      await expect(
        pipe.transform(
          { serviceIds: '', fromDate: '2026-12-01', toDate: '2026-12-10' },
          metadata,
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        pipe.transform(
          { serviceIds: '1,abc', fromDate: '2026-12-01', toDate: '2026-12-10' },
          metadata,
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        pipe.transform(
          {
            serviceIds: '1,2,3,4,5,6,7,8,9,10,11',
            fromDate: '2026-12-01',
            toDate: '2026-12-10',
          },
          metadata,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('findById', () => {
    it('should return schedule details', async () => {
      const schedule = new Schedule(
        1,
        '2026-11-28',
        '08:00:00',
        2,
        10,
        1,
        new Date(),
        new Date(),
        new Service(1, 'Sân VIP', 150000, null, 1),
      );
      mockService.schedules = [schedule];

      const result = await controller.findById(1);

      expect(result).toBeDefined();
      expect(result.id).toBe(1);
      expect(result.serviceId).toBe(1);
      expect(result.serviceName).toBe('Sân VIP');
      expect(result.bookedSlots).toBe(0);
      expect(result.availableSlots).toBe(10);
      expect(result.bookings).toEqual([]);
      expect(mockService.lastFindByIdParam).toBe(1);
    });

    it('should return bookings filtered by role (BR-06): Guest gets empty, Staff gets all, Customer gets own', async () => {
      const customer1 = new User('C1', 'c1@gmail.com', 'hash', UserRole.CUSTOMER, true, 2);
      const customer2 = new User('C2', 'c2@gmail.com', 'hash', UserRole.CUSTOMER, true, 3);

      const booking1 = new Booking(2, 1, 2, 100000, BookingStatus.CONFIRMED, 's1', null, null, null, null, 101, new Date(), new Date(), customer1);
      const booking2 = new Booking(3, 1, 1, 100000, BookingStatus.PENDING, 's2', null, null, null, null, 102, new Date(), new Date(), customer2);

      const schedule = new ScheduleDetailDto(
        1,
        '2026-11-28',
        '08:00:00',
        2,
        10,
        3,
        1,
        new Date(),
        new Date(),
        new Service(1, 'Sân VIP', 150000, null, 1),
        [booking1, booking2],
      );
      mockService.schedules = [schedule];

      // 1. Guest (no token / undefined user)
      const guestResult = await controller.findById(1, undefined);
      expect(guestResult.bookedSlots).toBe(3);
      expect(guestResult.availableSlots).toBe(7);
      expect(guestResult.bookings).toEqual([]);

      // 2. Staff user -> sees all bookings
      const staffUser = { id: 10, email: 'staff@gmail.com', role: UserRole.STAFF };
      const staffResult = await controller.findById(1, staffUser);
      expect(staffResult.bookings).toHaveLength(2);
      expect(staffResult.bookings.map((b) => b.id)).toEqual([101, 102]);

      // 3. Customer 1 -> sees only own latest booking (forwarded user to service)
      const customer1User = { id: 2, email: 'c1@gmail.com', role: UserRole.CUSTOMER };
      const c1Result = await controller.findById(1, customer1User);
      expect(mockService.lastFindByIdUser).toEqual(customer1User);
      expect(c1Result.bookings).toHaveLength(1);
      expect(c1Result.bookings[0].id).toBe(101);
      expect(c1Result.bookings[0].customerEmail).toBe('c1@gmail.com');

      // 4. Customer 2 -> sees only own booking
      const customer2User = { id: 3, email: 'c2@gmail.com', role: UserRole.CUSTOMER };
      const c2Result = await controller.findById(1, customer2User);
      expect(c2Result.bookings).toHaveLength(1);
      expect(c2Result.bookings[0].id).toBe(102);

      // 5. Customer with no bookings -> sees empty array
      const otherCustomer = { id: 99, email: 'other@gmail.com', role: UserRole.CUSTOMER };
      const otherResult = await controller.findById(1, otherCustomer);
      expect(otherResult.bookings).toEqual([]);
    });

    it('should throw NotFoundException if schedule does not exist', async () => {
      await expect(controller.findById(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should create schedule and return detail dto', async () => {
      const dto: CreateScheduleDto = {
        serviceId: 1,
        date: '2026-11-28',
        startTime: '08:00:00',
        duration: 2,
        totalSlots: 10,
      };

      const result = await controller.create(dto);

      expect(result).toBeDefined();
      expect(result.id).toBe(1);
      expect(result.serviceId).toBe(1);
      expect(result.startTime).toBe('08:00:00');
      expect(result.totalSlots).toBe(10);
      expect(result.bookedSlots).toBe(0);
      expect(result.availableSlots).toBe(10);
      expect(mockService.lastCreateDto).toEqual(dto);
    });
  });

  describe('update', () => {
    it('should update schedule and return updated detail dto', async () => {
      const schedule = new Schedule(
        1,
        '2026-11-28',
        '08:00:00',
        2,
        10,
        1,
        new Date(),
        new Date(),
      );
      mockService.schedules = [schedule];

      const dto: UpdateScheduleDto = {
        startTime: '09:00:00',
        duration: 3,
        totalSlots: 15,
      };

      const result = await controller.update(1, dto);

      expect(result).toBeDefined();
      expect(result.startTime).toBe('09:00:00');
      expect(result.duration).toBe(3);
      expect(result.totalSlots).toBe(15);
      expect(result.availableSlots).toBe(15);
      expect(mockService.lastUpdateParam).toEqual({ id: 1, dto });
    });

    it('should throw NotFoundException if updating non-existing schedule', async () => {
      await expect(
        controller.update(999, { totalSlots: 20 }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('delete', () => {
    it('should delete schedule and return success message', async () => {
      const schedule = new Schedule(
        1,
        '2026-11-28',
        '08:00:00',
        2,
        10,
        1,
        new Date(),
        new Date(),
      );
      mockService.schedules = [schedule];

      const result = await controller.delete(1);

      expect(result).toEqual({
        statusCode: HttpStatus.OK,
        message: 'Xóa lịch và booking liên kết thành công',
      });
      expect(mockService.lastDeleteParam).toBe(1);
      expect(mockService.schedules).toHaveLength(0);
    });

    it('should throw NotFoundException if deleting non-existing schedule', async () => {
      await expect(controller.delete(999)).rejects.toThrow(NotFoundException);
    });
  });
});
