import { jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { BookingsService } from './bookings.service';
import {
  BookingRepository,
  FindAllBookingsOptions,
} from '../../domain/repositories/booking.repository.port';
import { SchedulesService } from '../../../schedules';
import { Booking } from '../../domain/entities/booking.entity';
import { BookingStatus } from '../../domain/enums';
import { UserRole } from '../../../users/domain/enums/user-role.enum';
import { Schedule } from '../../../schedules/domain/entities/schedule.entity';
import { ScheduleDetailDto } from '../../../schedules/domain/dto';
import { Service } from '../../../services/domain/entities/service.entity';
import { Provider } from '../../../providers/domain/entities/provider.entity';

class MockBookingRepository extends BookingRepository {
  bookings: Booking[] = [];
  bookedSlots = 0;
  lastFkUpdateCall?: {
    processedById: number | null;
    customerId?: number;
    scheduleId?: number;
    serviceId?: number;
    providerId?: number;
  };

  async findById(id: number): Promise<Booking | null> {
    return this.bookings.find((b) => b.id === id) ?? null;
  }

  async findByCustomerId(
    customerId: number,
    _page?: number,
    _limit?: number,
    status?: BookingStatus,
  ): Promise<[Booking[], number]> {
    let result = this.bookings.filter((b) => b.customerId === customerId);
    if (status) {
      result = result.filter((b) => b.status === status);
    }
    return [result, result.length];
  }

  async findAll(
    _options?: FindAllBookingsOptions,
  ): Promise<[Booking[], number]> {
    return [this.bookings, this.bookings.length];
  }

  async countBookedSlotsByScheduleId(_scheduleId: number): Promise<number> {
    return this.bookedSlots;
  }

  async create(data: Partial<Booking>): Promise<Booking> {
    const booking = new Booking(
      data.customerId!,
      data.scheduleId!,
      data.quantity ?? 1,
      data.unitPriceSnapshot ?? 0,
      data.status ?? BookingStatus.PENDING,
      data.sideNote ?? null,
      data.processedById ?? null,
      data.confirmedAt ?? null,
      data.cancelledAt ?? null,
      data.rejectedAt ?? null,
      this.bookings.length + 1,
      new Date(),
      new Date(),
      data.customer,
      data.schedule,
      data.processedBy,
      data.customerEmailSnapshot ?? '',
      data.serviceNameSnapshot ?? '',
      data.providerNameSnapshot ?? '',
      data.scheduleDateSnapshot ?? '',
      data.cancellationFeeRatio ?? 0,
    );
    this.bookings.push(booking);
    return booking;
  }

  async update(id: number, data: Partial<Booking>): Promise<Booking | null> {
    const booking = await this.findById(id);
    if (!booking) return null;

    if (data.status !== undefined) booking.status = data.status;
    if (data.sideNote !== undefined) booking.sideNote = data.sideNote;
    if (data.processedById !== undefined) booking.processedById = data.processedById;
    if (data.confirmedAt !== undefined) booking.confirmedAt = data.confirmedAt;
    if (data.cancelledAt !== undefined) booking.cancelledAt = data.cancelledAt;
    if (data.rejectedAt !== undefined) booking.rejectedAt = data.rejectedAt;
    if (data.cancellationFeeRatio !== undefined) {
      booking.cancellationFeeRatio = data.cancellationFeeRatio;
    }

    return booking;
  }

  async delete(id: number): Promise<boolean> {
    const idx = this.bookings.findIndex((b) => b.id === id);
    if (idx === -1) return false;
    this.bookings.splice(idx, 1);
    return true;
  }

  async updateOnForeignKeySetNull(
    processedById: number | null,
    customerId?: number,
    scheduleId?: number,
    serviceId?: number,
    providerId?: number,
  ): Promise<void> {
    this.lastFkUpdateCall = {
      processedById,
      customerId,
      scheduleId,
      serviceId,
      providerId,
    };
  }
}

class MockSchedulesService {
  schedules: Schedule[] = [];

  async findById(id: number): Promise<ScheduleDetailDto | null> {
    const found = this.schedules.find((s) => s.id === id);
    if (!found) return null;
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
  }
}

describe('BookingsService', () => {
  let service: BookingsService;
  let bookingRepo: MockBookingRepository;
  let scheduleRepo: MockSchedulesService;
  let mockConfigService: { get: jest.Mock<(key: string) => unknown> };

  const createSampleSchedule = (
    id: number = 10,
    totalSlots: number = 5,
    price: number = 150000,
    date: string = '2099-01-01',
    startTime: string = '08:00:00',
  ): Schedule => {
    const provider = new Provider('CLB Thể thao Pegasus', 'Mô tả', 1);
    const testService = new Service(
      1,
      'Sân VIP',
      price,
      'Mô tả',
      1,
      new Date(),
      new Date(),
      provider,
    );
    return new Schedule(
      1,
      date,
      startTime,
      2,
      totalSlots,
      id,
      new Date(),
      new Date(),
      testService,
    );
  };

  beforeEach(async () => {
    bookingRepo = new MockBookingRepository();
    scheduleRepo = new MockSchedulesService();
    mockConfigService = {
      get: jest.fn((key: string) =>
        key === 'app.cancellationFeeRatio' ? 0.1 : undefined,
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        {
          provide: BookingRepository,
          useValue: bookingRepo,
        },
        {
          provide: SchedulesService,
          useValue: scheduleRepo,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should throw BadRequestException when quantity < 1', async () => {
      await expect(
        service.create(2, { scheduleId: 10, quantity: 0 }, 'customer2@example.com'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when schedule does not exist', async () => {
      await expect(
        service.create(2, { scheduleId: 999, quantity: 2 }, 'customer2@example.com'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when requested quantity exceeds available slots', async () => {
      const schedule = createSampleSchedule(10, 5);
      scheduleRepo.schedules.push(schedule);
      bookingRepo.bookedSlots = 4; // Only 1 slot left

      await expect(
        service.create(2, { scheduleId: 10, quantity: 2 }, 'customer2@example.com'),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw BadRequestException when schedule has already started or ended', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-12-07T02:00:00.000Z')); // 09:00:00+07:00

      try {
        const ongoingSchedule = createSampleSchedule(
          11,
          5,
          150000,
          '2026-12-07',
          '08:00:00',
        );
        const endedSchedule = createSampleSchedule(
          12,
          5,
          150000,
          '2026-12-06',
          '08:00:00',
        );
        scheduleRepo.schedules.push(ongoingSchedule, endedSchedule);

        await expect(
          service.create(2, { scheduleId: 11, quantity: 1 }, 'customer2@example.com'),
        ).rejects.toThrow(BadRequestException);
        await expect(
          service.create(2, { scheduleId: 12, quantity: 1 }, 'customer2@example.com'),
        ).rejects.toThrow(BadRequestException);
      } finally {
        jest.useRealTimers();
      }
    });

    it('should successfully create booking with unitPriceSnapshot from service and PENDING status', async () => {
      const schedule = createSampleSchedule(10, 5, 200000);
      scheduleRepo.schedules.push(schedule);
      bookingRepo.bookedSlots = 1;

      const result = await service.create(
        2,
        { scheduleId: 10, quantity: 2 },
        'customer2@example.com',
      );
      expect(result).toBeDefined();
      expect(result.id).toBe(1);
      expect(result.customerId).toBe(2);
      expect(result.scheduleId).toBe(10);
      expect(result.quantity).toBe(2);
      expect(result.unitPriceSnapshot).toBe(200000);
      expect(result.customerEmailSnapshot).toBe('customer2@example.com');
      expect(result.serviceNameSnapshot).toBe('Sân VIP');
      expect(result.providerNameSnapshot).toBe('CLB Thể thao Pegasus');
      expect(result.scheduleDateSnapshot).toBe('2099-01-01');
      expect(result.cancellationFeeRatio).toBe(0);
      expect(result.status).toBe(BookingStatus.PENDING);
      expect(result.totalPrice).toBe(400000);
    });
  });

  describe('findMyBookings', () => {
    it('should return bookings of the customer with sanitized pagination', async () => {
      await bookingRepo.create({ customerId: 2, scheduleId: 10, quantity: 1, unitPriceSnapshot: 100000 });
      await bookingRepo.create({ customerId: 3, scheduleId: 10, quantity: 1, unitPriceSnapshot: 100000 });

      const [list, total] = await service.findMyBookings(2, -1, 500);
      expect(total).toBe(1);
      expect(list.length).toBe(1);
      expect(list[0]?.customerId).toBe(2);
    });
  });

  describe('findAll', () => {
    it('should delegate to bookingRepository.findAll', async () => {
      await bookingRepo.create({ customerId: 2, scheduleId: 10, quantity: 1, unitPriceSnapshot: 100000 });

      const [list, total] = await service.findAll();
      expect(total).toBe(1);
      expect(list.length).toBe(1);
    });
  });

  describe('findById', () => {
    it('should throw NotFoundException if booking does not exist', async () => {
      await expect(
        service.findById(999, { id: 2, role: UserRole.CUSTOMER }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if Customer tries to view another user booking (IDOR)', async () => {
      const b = await bookingRepo.create({ customerId: 5, scheduleId: 10, quantity: 1, unitPriceSnapshot: 100000 });

      await expect(
        service.findById(b.id!, { id: 2, role: UserRole.CUSTOMER }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should allow Customer to view their own booking', async () => {
      const b = await bookingRepo.create({ customerId: 2, scheduleId: 10, quantity: 1, unitPriceSnapshot: 100000 });

      const result = await service.findById(b.id!, { id: 2, role: UserRole.CUSTOMER });
      expect(result.id).toBe(b.id);
    });

    it('should allow Staff or Admin to view any booking', async () => {
      const b = await bookingRepo.create({ customerId: 5, scheduleId: 10, quantity: 1, unitPriceSnapshot: 100000 });

      const result = await service.findById(b.id!, { id: 99, role: UserRole.STAFF });
      expect(result.id).toBe(b.id);
    });
  });

  describe('confirm', () => {
    it('should throw NotFoundException if booking not found', async () => {
      await expect(
        service.confirm(999, 99, { sideNote: 'Ok' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException if booking is not PENDING', async () => {
      const b = await bookingRepo.create({
        customerId: 2,
        scheduleId: 10,
        quantity: 1,
        unitPriceSnapshot: 100000,
        status: BookingStatus.CANCELLED,
      });

      await expect(
        service.confirm(b.id!, 99, { sideNote: 'Ok' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should confirm PENDING booking and set confirmedAt', async () => {
      const b = await bookingRepo.create({
        customerId: 2,
        scheduleId: 10,
        quantity: 1,
        unitPriceSnapshot: 100000,
        status: BookingStatus.PENDING,
      });

      const confirmed = await service.confirm(b.id!, 99, { sideNote: 'Đã nhận cọc' });
      expect(confirmed.status).toBe(BookingStatus.CONFIRMED);
      expect(confirmed.confirmedAt).toBeDefined();
      expect(confirmed.processedById).toBe(99);
      expect(confirmed.sideNote).toBe('Đã nhận cọc');
    });

    it('should throw BadRequestException if schedule has already started', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-12-07T01:00:00.000Z')); // 08:00:00+07:00

      try {
        const startedSchedule = createSampleSchedule(
          10,
          5,
          150000,
          '2026-12-07',
          '08:00:00',
        );
        const b = await bookingRepo.create({
          customerId: 2,
          scheduleId: 10,
          quantity: 1,
          unitPriceSnapshot: 100000,
          status: BookingStatus.PENDING,
          schedule: startedSchedule,
        });

        await expect(
          service.confirm(b.id!, 99, { sideNote: 'Ok' }),
        ).rejects.toThrow(BadRequestException);
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('reject', () => {
    it('should throw NotFoundException if booking not found', async () => {
      await expect(
        service.reject(999, 99, { reason: 'Hết sân' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException if booking is not PENDING', async () => {
      const b = await bookingRepo.create({
        customerId: 2,
        scheduleId: 10,
        quantity: 1,
        unitPriceSnapshot: 100000,
        status: BookingStatus.CONFIRMED,
      });

      await expect(
        service.reject(b.id!, 99, { reason: 'Hết sân' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should reject PENDING booking, set rejectedAt and sideNote', async () => {
      const b = await bookingRepo.create({
        customerId: 2,
        scheduleId: 10,
        quantity: 1,
        unitPriceSnapshot: 100000,
        status: BookingStatus.PENDING,
      });

      const rejected = await service.reject(b.id!, 99, { reason: 'Bảo trì sân' });
      expect(rejected.status).toBe(BookingStatus.REJECTED);
      expect(rejected.rejectedAt).toBeDefined();
      expect(rejected.processedById).toBe(99);
      expect(rejected.sideNote).toBe('Bảo trì sân');
    });

    it('should throw BadRequestException if schedule has already started', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-12-07T01:30:00.000Z')); // 08:30:00+07:00

      try {
        const startedSchedule = createSampleSchedule(
          10,
          5,
          150000,
          '2026-12-07',
          '08:00:00',
        );
        scheduleRepo.schedules.push(startedSchedule);
        const b = await bookingRepo.create({
          customerId: 2,
          scheduleId: 10,
          quantity: 1,
          unitPriceSnapshot: 100000,
          status: BookingStatus.PENDING,
        });

        await expect(
          service.reject(b.id!, 99, { reason: 'Quá giờ' }),
        ).rejects.toThrow(BadRequestException);
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('cancel & BR-03 Fee Policy', () => {
    it('should throw NotFoundException if booking not found', async () => {
      await expect(
        service.cancel(999, { id: 2, role: UserRole.CUSTOMER }, { reason: 'Bận' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException if booking is already CANCELLED or REJECTED', async () => {
      const b = await bookingRepo.create({
        customerId: 2,
        scheduleId: 10,
        quantity: 1,
        unitPriceSnapshot: 100000,
        status: BookingStatus.REJECTED,
      });

      await expect(
        service.cancel(b.id!, { id: 2, role: UserRole.CUSTOMER }, { reason: 'Bận' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ForbiddenException if Customer tries to cancel another user booking', async () => {
      const b = await bookingRepo.create({
        customerId: 5,
        scheduleId: 10,
        quantity: 1,
        unitPriceSnapshot: 100000,
        status: BookingStatus.PENDING,
      });

      await expect(
        service.cancel(b.id!, { id: 2, role: UserRole.CUSTOMER }, { reason: 'Bận' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should calculate 0 fee when Customer cancels PENDING booking', async () => {
      const b = await bookingRepo.create({
        customerId: 2,
        scheduleId: 10,
        quantity: 2,
        unitPriceSnapshot: 100000,
        status: BookingStatus.PENDING,
      });

      const cancelled = await service.cancel(
        b.id!,
        { id: 2, role: UserRole.CUSTOMER },
        { reason: 'Đổi ý' },
      );

      expect(cancelled.status).toBe(BookingStatus.CANCELLED);
      expect(cancelled.processedById).toBe(2);
      expect(cancelled.cancellationFeeRatio).toBe(0);
      expect(cancelled.cancellationFee).toBe(0);
    });

    it('should calculate cancellation fee from configured ratio when Customer cancels CONFIRMED booking', async () => {
      mockConfigService.get.mockImplementation((key: string) =>
        key === 'app.cancellationFeeRatio' ? 0.2 : undefined,
      );

      const b = await bookingRepo.create({
        customerId: 2,
        scheduleId: 10,
        quantity: 2,
        unitPriceSnapshot: 150000,
        status: BookingStatus.CONFIRMED,
        confirmedAt: new Date(),
      });

      const cancelled = await service.cancel(
        b.id!,
        { id: 2, role: UserRole.CUSTOMER },
        { reason: 'Bận việc' },
      );

      expect(cancelled.status).toBe(BookingStatus.CANCELLED);
      expect(cancelled.processedById).toBe(2);
      expect(cancelled.cancellationFeeRatio).toBe(0.2);
      // Total price = 2 * 150.000 = 300.000 -> 20% fee = 60.000
      expect(cancelled.cancellationFee).toBe(60000);
    });

    it('should calculate 0 fee when Staff cancels CONFIRMED booking', async () => {
      const b = await bookingRepo.create({
        customerId: 2,
        scheduleId: 10,
        quantity: 2,
        unitPriceSnapshot: 150000,
        status: BookingStatus.CONFIRMED,
        confirmedAt: new Date(),
      });

      const cancelled = await service.cancel(
        b.id!,
        { id: 99, role: UserRole.STAFF },
        { reason: 'Lý do vận hành sự cố' },
      );

      expect(cancelled.status).toBe(BookingStatus.CANCELLED);
      expect(cancelled.processedById).toBe(99);
      expect(cancelled.cancellationFeeRatio).toBe(0);
      expect(cancelled.cancellationFee).toBe(0);
    });

    it('should throw BadRequestException when cancelling booking whose schedule has already started', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-12-07T02:00:00.000Z')); // 09:00:00+07:00

      try {
        const startedSchedule = createSampleSchedule(
          10,
          5,
          150000,
          '2026-12-07',
          '08:00:00',
        );
        const b = await bookingRepo.create({
          customerId: 2,
          scheduleId: 10,
          quantity: 1,
          unitPriceSnapshot: 100000,
          status: BookingStatus.CONFIRMED,
          confirmedAt: new Date('2026-12-06T10:00:00.000Z'),
          schedule: startedSchedule,
        });

        await expect(
          service.cancel(
            b.id!,
            { id: 2, role: UserRole.CUSTOMER },
            { reason: 'Hủy muộn' },
          ),
        ).rejects.toThrow(BadRequestException);
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('updateOnForeignKeySetNull', () => {
    it('should delegate parent deletion cleanup to bookingRepository.updateOnForeignKeySetNull', async () => {
      await service.updateOnForeignKeySetNull(99, {
        customerId: 2,
        providerId: 10,
      });

      expect(bookingRepo.lastFkUpdateCall).toEqual({
        processedById: 99,
        customerId: 2,
        scheduleId: undefined,
        serviceId: undefined,
        providerId: 10,
      });
    });
  });
});
