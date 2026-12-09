import { jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { BookingsService } from '../../../bookings/application/services/bookings.service';
import { SchedulesService } from './schedules.service';
import { ScheduleFindByIdUser, ScheduleRepository } from '../../domain/repositories/schedule.repository.port';
import { ScheduleDetailDto } from '../../domain/dto';
import { ServiceRepository } from '../../../services/domain/repositories/service.repository.port';
import { Schedule } from '../../domain/entities/schedule.entity';
import { Service } from '../../../services/domain/entities/service.entity';
import { ServiceDetailDto } from '../../../services/domain/dto';
import { Booking } from '../../../bookings/domain/entities/booking.entity';
import { BookingStatus } from '../../../bookings/domain/enums/booking-status.enum';
import { UserRole } from '../../../users/domain/enums/user-role.enum';

class MockServiceRepository extends ServiceRepository {
  services: Service[] = [];

  async findById(id: number): Promise<ServiceDetailDto | null> {
    const found = this.services.find((s) => s.id === id);
    if (!found) return null;
    return new ServiceDetailDto(
      found.providerId,
      found.name,
      found.price,
      found.description,
      found.id,
      found.createdAt,
      found.updatedAt,
      found.provider,
    );
  }

  async findAll(): Promise<[Service[], number]> {
    return [this.services, this.services.length];
  }

  async create(
    providerId: number,
    name: string,
    price: number,
    description?: string | null,
  ): Promise<ServiceDetailDto> {
    const s = new ServiceDetailDto(
      providerId,
      name,
      price,
      description ?? null,
      this.services.length + 1,
      new Date(),
      new Date(),
      undefined,
      [],
    );
    this.services.push(s);
    return s;
  }

  async update(): Promise<ServiceDetailDto | null> {
    return null;
  }

  async delete(): Promise<boolean> {
    return true;
  }
}

class MockScheduleRepository extends ScheduleRepository {
  schedules: Schedule[] = [];
  lastFindByIdUser?: ScheduleFindByIdUser;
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

  async findById(
    id: number,
    user?: ScheduleFindByIdUser,
  ): Promise<ScheduleDetailDto | null> {
    this.lastFindByIdUser = user;
    const found = this.schedules.find((s) => s.id === id);
    if (!found) return null;
    const bookedSlots = (found.bookings ?? [])
      .filter(
        (b) =>
          b.status === BookingStatus.PENDING ||
          b.status === BookingStatus.CONFIRMED,
      )
      .reduce((sum, b) => sum + b.quantity, 0);
    return new ScheduleDetailDto(
      found.serviceId,
      found.date,
      found.startTime,
      found.duration,
      found.totalSlots,
      bookedSlots,
      found.id,
      found.createdAt,
      found.updatedAt,
      found.service,
      found.bookings,
    );
  }

  async findAll(
    page: number = 1,
    limit: number = 10,
    serviceId?: number,
    date?: string,
    fromDate?: string,
    toDate?: string,
  ): Promise<[Schedule[], number]> {
    this.lastFindAllParams = { page, limit, serviceId, date, fromDate, toDate };
    let filtered = [...this.schedules];
    if (serviceId !== undefined) {
      filtered = filtered.filter((s) => s.serviceId === serviceId);
    }
    if (date !== undefined) {
      filtered = filtered.filter((s) => s.date === date);
    }
    return [filtered, filtered.length];
  }

  async findTimeline(
    serviceIds: number[],
    fromDate: string,
    toDate: string,
    customerId?: number,
  ): Promise<ScheduleDetailDto[]> {
    this.lastFindTimelineParams = { serviceIds, fromDate, toDate, customerId };
    const idSet = new Set(serviceIds);
    return this.schedules
      .filter((s) => idSet.has(s.serviceId))
      .map(
        (s) =>
          new ScheduleDetailDto(
            s.serviceId,
            s.date,
            s.startTime,
            s.duration,
            s.totalSlots,
            0,
            s.id,
            s.createdAt,
            s.updatedAt,
            s.service,
            customerId ? (s.bookings ?? []).filter((b) => b.customerId === customerId).slice(0, 1) : [],
          ),
      );
  }

  async create(
    serviceId: number,
    date: string,
    startTime: string,
    duration: number,
    totalSlots: number,
  ): Promise<ScheduleDetailDto> {
    const s = new ScheduleDetailDto(
      serviceId,
      date,
      startTime,
      duration,
      totalSlots,
      0,
      this.schedules.length + 1,
      new Date(),
      new Date(),
      undefined,
      [],
    );
    this.schedules.push(s);
    return s;
  }

  async update(
    id: number,
    startTime?: string,
    duration?: number,
    totalSlots?: number,
  ): Promise<ScheduleDetailDto | null> {
    const s = this.schedules.find((item) => item.id === id);
    if (!s) return null;
    if (startTime !== undefined) s.startTime = startTime;
    if (duration !== undefined) s.duration = duration;
    if (totalSlots !== undefined) s.totalSlots = totalSlots;
    return new ScheduleDetailDto(
      s.serviceId,
      s.date,
      s.startTime,
      s.duration,
      s.totalSlots,
      0,
      s.id,
      s.createdAt,
      s.updatedAt,
      s.service,
      s.bookings,
    );
  }

  async delete(id: number): Promise<boolean> {
    const idx = this.schedules.findIndex((s) => s.id === id);
    if (idx === -1) return false;
    this.schedules.splice(idx, 1);
    return true;
  }

  async isScheduleOverlap(
    serviceId: number,
    fromDateTime: string,
    toDateTime: string,
    excludeScheduleId?: number,
  ): Promise<boolean> {
    const targetStart = Date.parse(fromDateTime.replace(' ', 'T') + 'Z');
    const targetEnd = Date.parse(toDateTime.replace(' ', 'T') + 'Z');

    return this.schedules.some((s) => {
      if (s.serviceId !== serviceId) return false;
      if (excludeScheduleId !== undefined && s.id === excludeScheduleId) {
        return false;
      }
      const normalizedTime =
        s.startTime.length === 5 ? `${s.startTime}:00` : s.startTime;
      const existingStart = Date.parse(`${s.date}T${normalizedTime}Z`);
      const existingEnd = existingStart + s.duration * 3600000;
      return existingStart < targetEnd && existingEnd > targetStart;
    });
  }
}

describe('SchedulesService', () => {
  let service: SchedulesService;
  let scheduleRepo: MockScheduleRepository;
  let serviceRepo: MockServiceRepository;
  let mockBookingsService: { updateOnForeignKeySetNull: jest.Mock<(...args: any[]) => Promise<void>> };

  // Use a future date for tests
  const futureDate = '2099-01-01';

  beforeEach(async () => {
    scheduleRepo = new MockScheduleRepository();
    serviceRepo = new MockServiceRepository();
    mockBookingsService = {
      updateOnForeignKeySetNull: jest.fn<(...args: any[]) => Promise<void>>().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SchedulesService,
        {
          provide: ScheduleRepository,
          useValue: scheduleRepo,
        },
        {
          provide: ServiceRepository,
          useValue: serviceRepo,
        },
        {
          provide: BookingsService,
          useValue: mockBookingsService,
        },
      ],
    }).compile();

    service = module.get<SchedulesService>(SchedulesService);

    // Seed mock service
    await serviceRepo.create(1, 'Sân cầu lông VIP', 100000);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should throw NotFoundException if service does not exist', async () => {
      await expect(
        service.create({
          serviceId: 999,
          date: futureDate,
          startTime: '08:00:00',
          duration: 2,
          totalSlots: 10,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if totalSlots <= 0', async () => {
      await expect(
        service.create({
          serviceId: 1,
          date: futureDate,
          startTime: '08:00:00',
          duration: 2,
          totalSlots: 0,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if duration <= 0', async () => {
      await expect(
        service.create({
          serviceId: 1,
          date: futureDate,
          startTime: '08:00:00',
          duration: 0,
          totalSlots: 10,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if date is in the past', async () => {
      await expect(
        service.create({
          serviceId: 1,
          date: '2020-01-01',
          startTime: '08:00:00',
          duration: 2,
          totalSlots: 10,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if date is today (+07:00) and startTime has already passed', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-12-07T03:00:00.000Z')); // 10:00:00+07:00

      try {
        await expect(
          service.create({
            serviceId: 1,
            date: '2026-12-07',
            startTime: '09:30:00',
            duration: 2,
            totalSlots: 10,
          }),
        ).rejects.toThrow(BadRequestException);
      } finally {
        jest.useRealTimers();
      }
    });

    it('should allow creating schedule when date is today (+07:00) and startTime is in the future', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-12-07T03:00:00.000Z')); // 10:00:00+07:00

      try {
        const result = await service.create({
          serviceId: 1,
          date: '2026-12-07',
          startTime: '10:30:00',
          duration: 2,
          totalSlots: 10,
        });
        expect(result).toBeDefined();
        expect(result.date).toBe('2026-12-07');
        expect(result.startTime).toBe('10:30:00');
      } finally {
        jest.useRealTimers();
      }
    });

    it('should create schedule successfully when valid and no overlap', async () => {
      const result = await service.create({
        serviceId: 1,
        date: futureDate,
        startTime: '08:00:00',
        duration: 2,
        totalSlots: 10,
      });

      expect(result).toBeDefined();
      expect(result.id).toBe(1);
      expect(result.service?.name).toBe('Sân cầu lông VIP');
    });

    describe('BR-05: Overlap detection', () => {
      beforeEach(async () => {
        // Base schedule: 08:00 to 10:00 (duration = 2)
        await service.create({
          serviceId: 1,
          date: futureDate,
          startTime: '08:00:00',
          duration: 2,
          totalSlots: 5,
        });
      });

      it('should throw ConflictException if new schedule starts during existing schedule', async () => {
        // 09:00 - 11:00 overlaps with 08:00 - 10:00
        await expect(
          service.create({
            serviceId: 1,
            date: futureDate,
            startTime: '09:00:00',
            duration: 2,
            totalSlots: 5,
          }),
        ).rejects.toThrow(ConflictException);
      });

      it('should throw ConflictException if new schedule ends during existing schedule', async () => {
        // 07:00 - 09:00 overlaps with 08:00 - 10:00
        await expect(
          service.create({
            serviceId: 1,
            date: futureDate,
            startTime: '07:00:00',
            duration: 2,
            totalSlots: 5,
          }),
        ).rejects.toThrow(ConflictException);
      });

      it('should throw ConflictException if new schedule is completely inside existing schedule', async () => {
        // 08:30 - 09:30 inside 08:00 - 10:00
        await expect(
          service.create({
            serviceId: 1,
            date: futureDate,
            startTime: '08:30:00',
            duration: 1,
            totalSlots: 5,
          }),
        ).rejects.toThrow(ConflictException);
      });

      it('should throw ConflictException if new schedule completely wraps existing schedule', async () => {
        // 07:00 - 11:00 wraps 08:00 - 10:00
        await expect(
          service.create({
            serviceId: 1,
            date: futureDate,
            startTime: '07:00:00',
            duration: 4,
            totalSlots: 5,
          }),
        ).rejects.toThrow(ConflictException);
      });

      it('should allow adjacent schedule that ends exactly when existing schedule starts', async () => {
        // 06:00 - 08:00 touches 08:00 - 10:00
        const result = await service.create({
          serviceId: 1,
          date: futureDate,
          startTime: '06:00:00',
          duration: 2,
          totalSlots: 5,
        });
        expect(result).toBeDefined();
        expect(result.startTime).toBe('06:00:00');
      });

      it('should allow adjacent schedule that starts exactly when existing schedule ends', async () => {
        // 10:00 - 12:00 touches 08:00 - 10:00
        const result = await service.create({
          serviceId: 1,
          date: futureDate,
          startTime: '10:00:00',
          duration: 2,
          totalSlots: 5,
        });
        expect(result).toBeDefined();
        expect(result.startTime).toBe('10:00:00');
      });

      it('should allow schedule on a different date even with same time', async () => {
        const result = await service.create({
          serviceId: 1,
          date: '2099-01-02',
          startTime: '08:00:00',
          duration: 2,
          totalSlots: 5,
        });
        expect(result).toBeDefined();
        expect(result.date).toBe('2099-01-02');
      });

      it('should allow multi-day schedule with duration > 24 hours', async () => {
        const result = await service.create({
          serviceId: 1,
          date: '2099-02-01',
          startTime: '08:00:00',
          duration: 48,
          totalSlots: 10,
        });
        expect(result).toBeDefined();
        expect(result.duration).toBe(48);
      });

      it('should reject schedule that overlaps with multi-day schedule across days (BR-05)', async () => {
        // Multi-day schedule created on 2099-02-01 08:00 to 2099-02-03 08:00 (duration: 48)
        await service.create({
          serviceId: 1,
          date: '2099-02-01',
          startTime: '08:00:00',
          duration: 48,
          totalSlots: 10,
        });

        // Try creating on 2099-02-02 10:00 (inside the 48-hour window)
        await expect(
          service.create({
            serviceId: 1,
            date: '2099-02-02',
            startTime: '10:00:00',
            duration: 2,
            totalSlots: 5,
          }),
        ).rejects.toThrow(ConflictException);
      });

      it('should allow schedule immediately adjacent to multi-day schedule at boundary', async () => {
        // Multi-day schedule: 2099-03-01 08:00 to 2099-03-03 08:00 (48h)
        await service.create({
          serviceId: 1,
          date: '2099-03-01',
          startTime: '08:00:00',
          duration: 48,
          totalSlots: 10,
        });

        // Starts right when multi-day ends: 2099-03-03 08:00
        const result = await service.create({
          serviceId: 1,
          date: '2099-03-03',
          startTime: '08:00:00',
          duration: 2,
          totalSlots: 5,
        });
        expect(result).toBeDefined();
        expect(result.date).toBe('2099-03-03');
      });
    });
  });

  describe('findAll', () => {
    it('should return paginated schedules', async () => {
      await service.create({
        serviceId: 1,
        date: futureDate,
        startTime: '08:00:00',
        duration: 2,
        totalSlots: 10,
      });

      const [schedules, total] = await service.findAll(1, 10, 1, futureDate);
      expect(total).toBe(1);
      expect(schedules).toHaveLength(1);
      expect(scheduleRepo.lastFindAllParams?.serviceId).toBe(1);
    });
  });

  describe('findById', () => {
    it('should throw NotFoundException if schedule does not exist', async () => {
      await expect(service.findById(999)).rejects.toThrow(NotFoundException);
    });

    it('should return schedule if found', async () => {
      const created = await service.create({
        serviceId: 1,
        date: futureDate,
        startTime: '08:00:00',
        duration: 2,
        totalSlots: 10,
      });

      const found = await service.findById(created.id!);
      expect(found).toBeDefined();
      expect(found.id).toBe(created.id);
    });

    it('should forward user context to scheduleRepository.findById', async () => {
      const created = await service.create({
        serviceId: 1,
        date: futureDate,
        startTime: '08:00:00',
        duration: 2,
        totalSlots: 10,
      });

      const customer = { id: 42, role: UserRole.CUSTOMER };
      await service.findById(created.id!, customer);
      expect(scheduleRepo.lastFindByIdUser).toEqual(customer);
    });
  });

  describe('update', () => {
    let createdSchedule: Schedule;

    beforeEach(async () => {
      createdSchedule = await service.create({
        serviceId: 1,
        date: futureDate,
        startTime: '08:00:00',
        duration: 2,
        totalSlots: 10,
      });
      // Another schedule on same day: 14:00 - 16:00
      await service.create({
        serviceId: 1,
        date: futureDate,
        startTime: '14:00:00',
        duration: 2,
        totalSlots: 10,
      });
    });

    it('should throw NotFoundException if schedule does not exist', async () => {
      await expect(
        service.update(999, { totalSlots: 20 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if totalSlots <= 0', async () => {
      await expect(
        service.update(createdSchedule.id!, { totalSlots: 0 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if new totalSlots < bookedSlots', async () => {
      createdSchedule.bookings = [
        new Booking(2, createdSchedule.id!, 3, 100000, BookingStatus.CONFIRMED),
      ];

      await expect(
        service.update(createdSchedule.id!, { totalSlots: 2 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if duration <= 0', async () => {
      await expect(
        service.update(createdSchedule.id!, { duration: 0 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException if new time overlaps with another schedule', async () => {
      // Move 08:00-10:00 to 14:30-16:30 (overlaps with 14:00-16:00)
      await expect(
        service.update(createdSchedule.id!, {
          startTime: '14:30:00',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should update successfully when new time does not overlap', async () => {
      const updated = await service.update(createdSchedule.id!, {
        startTime: '10:30:00',
        duration: 1,
        totalSlots: 15,
      });

      expect(updated.startTime).toBe('10:30:00');
      expect(updated.duration).toBe(1);
      expect(updated.totalSlots).toBe(15);
    });

    it('should allow updating other fields without changing time', async () => {
      const updated = await service.update(createdSchedule.id!, {
        totalSlots: 20,
      });
      expect(updated.totalSlots).toBe(20);
      expect(updated.startTime).toBe('08:00:00');
    });
  });

  describe('delete', () => {
    it('should throw NotFoundException if schedule does not exist', async () => {
      await expect(service.delete(999)).rejects.toThrow(NotFoundException);
    });

    it('should delete schedule successfully', async () => {
      const created = await service.create({
        serviceId: 1,
        date: futureDate,
        startTime: '08:00:00',
        duration: 2,
        totalSlots: 10,
      });

      await service.delete(created.id!, 88);
      expect(mockBookingsService.updateOnForeignKeySetNull).toHaveBeenCalledWith(
        88,
        { scheduleId: created.id! },
      );
      await expect(service.findById(created.id!)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findTimeline', () => {
    it('should query timeline with valid 10-day inclusive range and deduplicated serviceIds', async () => {
      const s1 = await service.create({
        serviceId: 1,
        date: '2099-01-05',
        startTime: '08:00:00',
        duration: 2,
        totalSlots: 5,
      });

      const result = await service.findTimeline(
        [1, 1, 2],
        '2099-01-01',
        '2099-01-10',
      );

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(s1.id);
      expect(scheduleRepo.lastFindTimelineParams).toEqual({
        serviceIds: [1, 2],
        fromDate: '2099-01-01',
        toDate: '2099-01-10',
        customerId: undefined,
      });
    });

    it('should allow up to 10 serviceIds', async () => {
      const ids = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      await expect(
        service.findTimeline(ids, '2099-01-01', '2099-01-01'),
      ).resolves.toEqual([]);
    });

    it('should throw BadRequestException if serviceIds is empty', async () => {
      await expect(
        service.findTimeline([], '2099-01-01', '2099-01-05'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if serviceIds exceeds 10 items', async () => {
      const ids = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      await expect(
        service.findTimeline(ids, '2099-01-01', '2099-01-05'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if serviceIds contains non-positive or non-integer values', async () => {
      await expect(
        service.findTimeline([1, 0], '2099-01-01', '2099-01-05'),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.findTimeline([1.5], '2099-01-01', '2099-01-05'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if fromDate or toDate is invalid', async () => {
      await expect(
        service.findTimeline([1], '2099-02-30', '2099-03-02'),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.findTimeline([1], 'invalid-date', '2099-01-05'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if fromDate > toDate', async () => {
      await expect(
        service.findTimeline([1], '2099-01-10', '2099-01-01'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if date range exceeds 10 inclusive days', async () => {
      await expect(
        service.findTimeline([1], '2099-01-01', '2099-01-11'),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
