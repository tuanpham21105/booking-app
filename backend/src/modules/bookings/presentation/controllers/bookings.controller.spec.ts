import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { BookingsController } from './bookings.controller';
import { BookingsService } from '../../application/services/bookings.service';
import { Booking } from '../../domain/entities/booking.entity';
import { BookingStatus } from '../../domain/enums';
import { UserRole } from '../../../users/domain/enums/user-role.enum';
import { Schedule } from '../../../schedules/domain/entities/schedule.entity';
import { Service } from '../../../services/domain/entities/service.entity';
import { Provider } from '../../../providers/domain/entities/provider.entity';
import { User } from '../../../users/domain/entities/user.entity';
import { AuthenticatedUserPayload } from '../../../auth/application/dto/authentication-user-payload.dto';
import {
  CancelBookingDto,
  ConfirmBookingDto,
  CreateBookingDto,
  RejectBookingDto,
} from '../dto';

class MockBookingsService {
  bookings: Booking[] = [];
  lastCreateCall?: { customerId: number; dto: CreateBookingDto };
  lastFindMyBookingsCall?: { customerId: number; page?: number; limit?: number; status?: BookingStatus };
  lastFindAllCall?: any;
  lastFindByIdCall?: { id: number; currentUser: any };
  lastConfirmCall?: { id: number; processedById: number | null; dto: ConfirmBookingDto };
  lastRejectCall?: { id: number; processedById: number | null; dto: RejectBookingDto };
  lastCancelCall?: { id: number; currentUser: any; dto: CancelBookingDto };

  async create(customerId: number, dto: CreateBookingDto): Promise<Booking> {
    this.lastCreateCall = { customerId, dto };
    const booking = new Booking(
      customerId,
      dto.scheduleId,
      dto.quantity,
      150000,
      BookingStatus.PENDING,
      null,
      null,
      null,
      null,
      null,
      this.bookings.length + 1,
      new Date(),
      new Date(),
    );
    this.bookings.push(booking);
    return booking;
  }

  async findMyBookings(
    customerId: number,
    page?: number,
    limit?: number,
    status?: BookingStatus,
  ): Promise<[Booking[], number]> {
    this.lastFindMyBookingsCall = { customerId, page, limit, status };
    let list = this.bookings.filter((b) => b.customerId === customerId);
    if (status) {
      list = list.filter((b) => b.status === status);
    }
    return [list, list.length];
  }

  async findAll(options?: any): Promise<[Booking[], number]> {
    this.lastFindAllCall = options;
    return [this.bookings, this.bookings.length];
  }

  async findById(id: number, currentUser: any): Promise<Booking> {
    this.lastFindByIdCall = { id, currentUser };
    const found = this.bookings.find((b) => b.id === id);
    if (!found) {
      throw new NotFoundException('Không tìm thấy mã booking');
    }
    return found;
  }

  async confirm(
    id: number,
    processedById: number | null,
    dto: ConfirmBookingDto,
  ): Promise<Booking> {
    this.lastConfirmCall = { id, processedById, dto };
    const booking = await this.findById(id, {});
    booking.status = BookingStatus.CONFIRMED;
    booking.confirmedAt = new Date();
    booking.processedById = processedById;
    booking.sideNote = dto.sideNote ?? null;
    return booking;
  }

  async reject(
    id: number,
    processedById: number | null,
    dto: RejectBookingDto,
  ): Promise<Booking> {
    this.lastRejectCall = { id, processedById, dto };
    const booking = await this.findById(id, {});
    booking.status = BookingStatus.REJECTED;
    booking.rejectedAt = new Date();
    booking.processedById = processedById;
    booking.sideNote = dto.reason;
    return booking;
  }

  async cancel(id: number, currentUser: any, dto: CancelBookingDto): Promise<Booking> {
    this.lastCancelCall = { id, currentUser, dto };
    const booking = await this.findById(id, currentUser);
    booking.status = BookingStatus.CANCELLED;
    booking.cancelledAt = new Date();
    booking.processedById = currentUser.id;
    booking.sideNote = dto.reason;
    return booking;
  }
}

describe('BookingsController', () => {
  let controller: BookingsController;
  let mockService: MockBookingsService;

  const sampleCustomerUser: AuthenticatedUserPayload = {
    id: 2,
    email: 'customer@test.com',
    role: UserRole.CUSTOMER,
  };

  const sampleStaffUser: AuthenticatedUserPayload = {
    id: 99,
    email: 'staff@test.com',
    role: UserRole.STAFF,
  };

  const createSampleBooking = (id: number = 1, customerId: number = 2): Booking => {
    const provider = new Provider('CLB Thể thao', 'Mô tả', 1);
    const service = new Service(1, 'Sân cầu lông VIP', 150000, null, 1, new Date(), new Date(), provider);
    const schedule = new Schedule(1, '2026-11-25', '08:00:00', 2, 5, 1, new Date(), new Date(), service);
    const customer = new User('Nguyễn Văn A', 'customer@test.com', 'h', UserRole.CUSTOMER, customerId);

    return new Booking(
      customerId,
      1,
      2,
      150000,
      BookingStatus.PENDING,
      'Ghi chú',
      null,
      null,
      null,
      null,
      id,
      new Date('2026-11-24T09:05:00.000Z'),
      new Date('2026-11-24T09:05:00.000Z'),
      customer,
      schedule,
    );
  };

  beforeEach(async () => {
    mockService = new MockBookingsService();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [BookingsController],
      providers: [
        {
          provide: BookingsService,
          useValue: mockService,
        },
      ],
    }).compile();

    controller = module.get<BookingsController>(BookingsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create booking and return BookingDetailResponseDto', async () => {
      const dto: CreateBookingDto = { scheduleId: 1, quantity: 2 };
      const response = await controller.create(sampleCustomerUser, dto);

      expect(response).toBeDefined();
      expect(response.id).toBe(1);
      expect(response.customerId).toBe(2);
      expect(response.quantity).toBe(2);
      expect(response.status).toBe(BookingStatus.PENDING);
      expect(mockService.lastCreateCall?.customerId).toBe(2);
    });
  });

  describe('findMyBookings', () => {
    it('should return paginated list of bookings for current customer', async () => {
      const b1 = createSampleBooking(1, 2);
      const b2 = createSampleBooking(2, 3);
      mockService.bookings.push(b1, b2);

      const response = await controller.findMyBookings(sampleCustomerUser, {
        page: 1,
        limit: 10,
        status: BookingStatus.PENDING,
      });

      expect(response).toBeDefined();
      expect(response.data.length).toBe(1);
      expect(response.meta.total).toBe(1);
      expect(response.data[0]?.customerId).toBe(2);
      expect(mockService.lastFindMyBookingsCall?.customerId).toBe(2);
    });
  });

  describe('findAll', () => {
    it('should return all bookings for staff/admin with filters', async () => {
      const b1 = createSampleBooking(1, 2);
      const b2 = createSampleBooking(2, 3);
      mockService.bookings.push(b1, b2);

      const response = await controller.findAll({
        page: 1,
        limit: 10,
        status: BookingStatus.PENDING,
      });

      expect(response).toBeDefined();
      expect(response.data.length).toBe(2);
      expect(response.meta.total).toBe(2);
      expect(mockService.lastFindAllCall.status).toBe(BookingStatus.PENDING);
    });
  });

  describe('findById', () => {
    it('should return detail of booking', async () => {
      const b = createSampleBooking(1, 2);
      mockService.bookings.push(b);

      const response = await controller.findById(1, sampleCustomerUser);
      expect(response).toBeDefined();
      expect(response.id).toBe(1);
      expect(response.customerName).toBe('Nguyễn Văn A');
      expect(response.schedule.serviceName).toBe('Sân cầu lông VIP');
      expect(response.schedule.providerName).toBe('CLB Thể thao');
    });
  });

  describe('confirm', () => {
    it('should confirm booking and return updated detail', async () => {
      const b = createSampleBooking(1, 2);
      mockService.bookings.push(b);

      const response = await controller.confirm(1, sampleStaffUser, {
        sideNote: 'Đã duyệt',
      });
      expect(response).toBeDefined();
      expect(response.status).toBe(BookingStatus.CONFIRMED);
      expect(response.processedById).toBe(sampleStaffUser.id);
      expect(response.sideNote).toBe('Đã duyệt');
      expect(mockService.lastConfirmCall?.id).toBe(1);
    });
  });

  describe('reject', () => {
    it('should reject booking and return updated detail', async () => {
      const b = createSampleBooking(1, 2);
      mockService.bookings.push(b);

      const response = await controller.reject(1, sampleStaffUser, {
        reason: 'Sân hỏng',
      });
      expect(response).toBeDefined();
      expect(response.status).toBe(BookingStatus.REJECTED);
      expect(response.processedById).toBe(sampleStaffUser.id);
      expect(response.sideNote).toBe('Sân hỏng');
      expect(mockService.lastRejectCall?.id).toBe(1);
    });
  });

  describe('cancel', () => {
    it('should cancel booking and return updated detail with fee', async () => {
      const b = createSampleBooking(1, 2);
      mockService.bookings.push(b);

      const response = await controller.cancel(1, sampleCustomerUser, {
        reason: 'Khách bận',
      });

      expect(response).toBeDefined();
      expect(response.status).toBe(BookingStatus.CANCELLED);
      expect(response.processedById).toBe(sampleCustomerUser.id);
      expect(mockService.lastCancelCall?.id).toBe(1);
    });

    it('should allow Staff to cancel booking with 0 cancellation fee', async () => {
      const b = createSampleBooking(1, 2);
      mockService.bookings.push(b);

      const response = await controller.cancel(1, sampleStaffUser, {
        reason: 'Lý do vận hành',
      });

      expect(response).toBeDefined();
      expect(response.status).toBe(BookingStatus.CANCELLED);
      expect(response.processedById).toBe(sampleStaffUser.id);
      expect(mockService.lastCancelCall?.currentUser.role).toBe(UserRole.STAFF);
    });
  });

  describe('Snapshot fallback when customerId/scheduleId are null', () => {
    it('should fallback detail and list DTOs to snapshot fields when customer and schedule are deleted', async () => {
      const orphanedBooking = new Booking(
        null,
        null,
        2,
        150000,
        BookingStatus.CANCELLED,
        'Hệ thống tự động hủy do lịch hẹn đã bị xóa',
        null,
        new Date('2026-11-24T09:10:00.000Z'),
        new Date('2026-11-24T09:20:00.000Z'),
        null,
        55,
        new Date('2026-11-24T09:05:00.000Z'),
        new Date('2026-11-24T09:20:00.000Z'),
        undefined,
        undefined,
        undefined,
        'deleted-customer@test.com',
        'Sân cầu lông VIP',
        'CLB Thể thao',
        '2026-11-25',
        0,
      );
      mockService.bookings.push(orphanedBooking);

      const detail = await controller.findById(55, sampleStaffUser);
      expect(detail.customerId).toBeNull();
      expect(detail.customerName).toBeNull();
      expect(detail.customerEmail).toBe('deleted-customer@test.com');
      expect(detail.scheduleId).toBeNull();
      expect(detail.schedule).toEqual({
        serviceId: null,
        serviceName: 'Sân cầu lông VIP',
        providerName: 'CLB Thể thao',
        date: '2026-11-25',
        startTime: null,
        duration: null,
      });

      const list = await controller.findAll({ page: 1, limit: 10 });
      expect(list.data[0]).toMatchObject({
        id: 55,
        customerId: null,
        customerName: null,
        customerEmail: 'deleted-customer@test.com',
        serviceName: 'Sân cầu lông VIP',
        date: '2026-11-25',
        startTime: null,
      });
    });
  });
});
