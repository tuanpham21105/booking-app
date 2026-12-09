import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { TypeOrmBookingRepository } from './typeorm-booking.repository';
import { BookingOrmEntity } from '../entities/booking.orm-entity';
import { BookingStatus } from '../../../domain/enums';
import { UserOrmEntity } from '../../../../users/infrastructure/persistence/entities/user.orm-entity';
import { ScheduleOrmEntity } from '../../../../schedules/infrastructure/persistence/entities/schedule.orm-entity';
import { ServiceOrmEntity } from '../../../../services/infrastructure/persistence/entities/service.orm-entity';
import { ProviderOrmEntity } from '../../../../providers/infrastructure/persistence/entities/provider.orm-entity';

class MockQueryBuilder {
  whereClause: string[] = [];
  parameters: Record<string, any> = {};
  skipValue = 0;
  takeValue = 10;
  rawOneResult: any = { total: '5' };
  manyResult: BookingOrmEntity[] = [];
  manyAndCountResult: [BookingOrmEntity[], number] = [[], 0];

  leftJoin(): this {
    return this;
  }

  leftJoinAndSelect(): this {
    return this;
  }

  select(): this {
    return this;
  }

  where(clause: string, params?: Record<string, any>): this {
    this.whereClause.push(clause);
    if (params) Object.assign(this.parameters, params);
    return this;
  }

  andWhere(clause: string, params?: Record<string, any>): this {
    this.whereClause.push(clause);
    if (params) Object.assign(this.parameters, params);
    return this;
  }

  orderBy(): this {
    return this;
  }

  skip(value: number): this {
    this.skipValue = value;
    return this;
  }

  take(value: number): this {
    this.takeValue = value;
    return this;
  }

  async getRawOne(): Promise<any> {
    return this.rawOneResult;
  }

  async getMany(): Promise<BookingOrmEntity[]> {
    return this.manyResult;
  }

  async getManyAndCount(): Promise<[BookingOrmEntity[], number]> {
    return this.manyAndCountResult;
  }
}

class MockBookingOrmRepository {
  findOneResult: BookingOrmEntity | null = null;
  findAndCountResult: [BookingOrmEntity[], number] = [[], 0];
  createdEntity?: Partial<BookingOrmEntity>;
  savedEntity?: BookingOrmEntity;
  deletedId?: number;
  lastQuerySql?: string;
  lastQueryParams?: unknown[];
  queryCallsCount = 0;
  mockQb = new MockQueryBuilder();

  async query(sql: string, parameters?: unknown[]): Promise<unknown> {
    this.queryCallsCount += 1;
    this.lastQuerySql = sql;
    this.lastQueryParams = parameters;
    return [];
  }

  async findOne(): Promise<BookingOrmEntity | null> {
    return this.findOneResult;
  }

  async findAndCount(): Promise<[BookingOrmEntity[], number]> {
    return this.findAndCountResult;
  }

  createQueryBuilder(): MockQueryBuilder {
    return this.mockQb;
  }

  create(entity: Partial<BookingOrmEntity>): BookingOrmEntity {
    this.createdEntity = entity;
    const orm = new BookingOrmEntity();
    Object.assign(orm, entity);
    orm.id = 1;
    orm.createdAt = new Date('2026-11-28T00:00:00.000Z');
    orm.updatedAt = new Date('2026-11-28T00:00:00.000Z');
    return orm;
  }

  async save(entity: BookingOrmEntity): Promise<BookingOrmEntity> {
    this.savedEntity = entity;
    if (!entity.id) entity.id = 1;
    return entity;
  }

  async delete(id: number): Promise<{ affected?: number }> {
    this.deletedId = id;
    return { affected: id === 999 ? 0 : 1 };
  }
}

describe('TypeOrmBookingRepository', () => {
  let repository: TypeOrmBookingRepository;
  let mockOrm: MockBookingOrmRepository;

  const createSampleOrmEntity = (id: number = 1): BookingOrmEntity => {
    const user = new UserOrmEntity();
    user.id = 2;
    user.fullName = 'Nguyễn Văn A';
    user.email = 'customer@test.com';

    const provider = new ProviderOrmEntity();
    provider.id = 10;
    provider.name = 'Nhà xe ABC';

    const service = new ServiceOrmEntity();
    service.id = 20;
    service.name = 'Vé xe VIP';
    service.price = 250000;
    service.provider = provider;

    const schedule = new ScheduleOrmEntity();
    schedule.id = 30;
    schedule.serviceId = 20;
    schedule.date = '2026-12-01';
    schedule.startTime = '08:00:00';
    schedule.duration = 4;
    schedule.totalSlots = 20;
    schedule.service = service;

    const booking = new BookingOrmEntity();
    booking.id = id;
    booking.customerId = 2;
    booking.scheduleId = 30;
    booking.quantity = 2;
    booking.unitPriceSnapshot = 250000;
    booking.customerEmailSnapshot = 'customer@test.com';
    booking.serviceNameSnapshot = 'Vé xe VIP';
    booking.providerNameSnapshot = 'Nhà xe ABC';
    booking.scheduleDateSnapshot = '2026-12-01';
    booking.cancellationFeeRatio = 0;
    booking.status = BookingStatus.PENDING;
    booking.sideNote = 'Ghi chú test';
    booking.processedById = null;
    booking.confirmedAt = null;
    booking.cancelledAt = null;
    booking.rejectedAt = null;
    booking.createdAt = new Date('2026-11-28T10:00:00.000Z');
    booking.updatedAt = new Date('2026-11-28T10:00:00.000Z');
    booking.customer = user;
    booking.schedule = schedule;
    return booking;
  };

  beforeEach(async () => {
    mockOrm = new MockBookingOrmRepository();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TypeOrmBookingRepository,
        {
          provide: getRepositoryToken(BookingOrmEntity),
          useValue: mockOrm,
        },
      ],
    }).compile();

    repository = module.get<TypeOrmBookingRepository>(TypeOrmBookingRepository);
  });

  it('should be defined', () => {
    expect(repository).toBeDefined();
  });

  describe('findById', () => {
    it('should return null when booking is not found', async () => {
      mockOrm.findOneResult = null;
      const result = await repository.findById(999);
      expect(result).toBeNull();
    });

    it('should return domain Booking with nested relations when found', async () => {
      const orm = createSampleOrmEntity(1);
      mockOrm.findOneResult = orm;

      const result = await repository.findById(1);
      expect(result).not.toBeNull();
      expect(result?.id).toBe(1);
      expect(result?.customerId).toBe(2);
      expect(result?.customer?.fullName).toBe('Nguyễn Văn A');
      expect(result?.schedule?.id).toBe(30);
      expect(result?.schedule?.service?.name).toBe('Vé xe VIP');
      expect(result?.schedule?.service?.provider?.name).toBe('Nhà xe ABC');
    });

    it('should safely map preserved booking when customer and schedule are null', async () => {
      const orm = createSampleOrmEntity(2);
      orm.customerId = null;
      orm.scheduleId = null;
      orm.customer = null;
      orm.schedule = null;
      orm.processedBy = null;
      orm.status = BookingStatus.CANCELLED;
      orm.cancellationFeeRatio = 0.1;
      orm.customerEmailSnapshot = 'deleted@test.com';
      orm.serviceNameSnapshot = 'Dịch vụ đã xóa';
      orm.providerNameSnapshot = 'NCC đã xóa';
      orm.scheduleDateSnapshot = '2026-12-01';
      mockOrm.findOneResult = orm;

      const result = await repository.findById(2);
      expect(result).not.toBeNull();
      expect(result?.customerId).toBeNull();
      expect(result?.scheduleId).toBeNull();
      expect(result?.customer).toBeUndefined();
      expect(result?.schedule).toBeUndefined();
      expect(result?.processedBy).toBeUndefined();
      expect(result?.customerEmailSnapshot).toBe('deleted@test.com');
      expect(result?.serviceNameSnapshot).toBe('Dịch vụ đã xóa');
      expect(result?.providerNameSnapshot).toBe('NCC đã xóa');
      expect(result?.scheduleDateSnapshot).toBe('2026-12-01');
      expect(result?.cancellationFee).toBe(50000);
    });
  });

  describe('findByCustomerId', () => {
    it('should return list of bookings for customer with pagination and optional status filter', async () => {
      const orm = createSampleOrmEntity(1);
      mockOrm.findAndCountResult = [[orm], 1];

      const [list, total] = await repository.findByCustomerId(2, 1, 10, BookingStatus.PENDING);
      expect(total).toBe(1);
      expect(list.length).toBe(1);
      expect(list[0]?.id).toBe(1);
      expect(list[0]?.customer?.email).toBe('customer@test.com');
    });
  });

  describe('findAll', () => {
    it('should query bookings using QueryBuilder with multiple filters', async () => {
      const orm = createSampleOrmEntity(1);
      mockOrm.mockQb.manyAndCountResult = [[orm], 1];

      const [list, total] = await repository.findAll({
        page: 1,
        limit: 10,
        status: BookingStatus.PENDING,
        customerId: 2,
        serviceId: 20,
        date: '2026-12-01',
      });

      expect(total).toBe(1);
      expect(list.length).toBe(1);
      expect(mockOrm.mockQb.whereClause.length).toBe(4);
    });
  });

  describe('countBookedSlotsByScheduleId', () => {
    it('should return total booked slots from query builder', async () => {
      mockOrm.mockQb.rawOneResult = { total: '6' };

      const totalSlots = await repository.countBookedSlotsByScheduleId(30);
      expect(totalSlots).toBe(6);
    });

    it('should return 0 when no bookings found', async () => {
      mockOrm.mockQb.rawOneResult = null;

      const totalSlots = await repository.countBookedSlotsByScheduleId(30);
      expect(totalSlots).toBe(0);
    });
  });

  describe('create', () => {
    it('should create and return domain booking', async () => {
      const orm = createSampleOrmEntity(1);
      mockOrm.findOneResult = orm;

      const result = await repository.create({
        customerId: 2,
        scheduleId: 30,
        quantity: 2,
        unitPriceSnapshot: 250000,
        customerEmailSnapshot: 'customer@test.com',
        serviceNameSnapshot: 'Vé xe VIP',
        providerNameSnapshot: 'Nhà xe ABC',
        scheduleDateSnapshot: '2026-12-01',
        cancellationFeeRatio: 0,
        status: BookingStatus.PENDING,
      });

      expect(result).toBeDefined();
      expect(result.id).toBe(1);
      expect(result.quantity).toBe(2);
      expect(mockOrm.createdEntity?.customerEmailSnapshot).toBe('customer@test.com');
      expect(mockOrm.createdEntity?.serviceNameSnapshot).toBe('Vé xe VIP');
      expect(mockOrm.createdEntity?.providerNameSnapshot).toBe('Nhà xe ABC');
      expect(mockOrm.createdEntity?.scheduleDateSnapshot).toBe('2026-12-01');
      expect(mockOrm.createdEntity?.cancellationFeeRatio).toBe(0);
      expect(mockOrm.savedEntity).toBeDefined();
    });
  });

  describe('update', () => {
    it('should return null when booking to update does not exist', async () => {
      mockOrm.findOneResult = null;
      const result = await repository.update(999, { status: BookingStatus.CONFIRMED });
      expect(result).toBeNull();
    });

    it('should update fields and return reloaded booking', async () => {
      const orm = createSampleOrmEntity(1);
      mockOrm.findOneResult = orm;

      const result = await repository.update(1, {
        status: BookingStatus.CONFIRMED,
        confirmedAt: new Date(),
        sideNote: 'Đã duyệt',
        processedById: 5,
        cancelledAt: new Date(),
        rejectedAt: new Date(),
      });

      expect(result).toBeDefined();
      expect(mockOrm.savedEntity?.status).toBe(BookingStatus.CONFIRMED);
    });
  });

  describe('delete', () => {
    it('should return true when delete is successful', async () => {
      const result = await repository.delete(1);
      expect(result).toBe(true);
      expect(mockOrm.deletedId).toBe(1);
    });

    it('should return false when entity is not found to delete', async () => {
      const result = await repository.delete(999);
      expect(result).toBe(false);
    });
  });

  describe('updateOnForeignKeySetNull', () => {
    it('should return early without querying when all 4 parent ids are omitted', async () => {
      await repository.updateOnForeignKeySetNull(99);
      expect(mockOrm.queryCallsCount).toBe(0);
    });

    it('should execute single UPDATE query updating status, timestamps, ratio, processed_by_id and side_note by scheduleId', async () => {
      await repository.updateOnForeignKeySetNull(99, undefined, 30);

      expect(mockOrm.queryCallsCount).toBe(1);
      expect(mockOrm.lastQuerySql).toContain('UPDATE bookings b');
      expect(mockOrm.lastQuerySql).toContain('processed_by_id = $1');
      expect(mockOrm.lastQuerySql).toContain('side_note = CASE');
      const setClause = mockOrm.lastQuerySql?.split('FROM schedules s')[0] ?? '';
      expect(setClause).toContain('cancellation_fee_ratio = 0.0');
      expect(setClause).toContain("'REJECTED'::public.booking_status");
      expect(setClause).toContain("'CANCELLED'::public.booking_status");
      expect(setClause).toContain('rejected_at = CASE');
      expect(setClause).toContain('cancelled_at = CASE');
      expect(setClause).toContain('updated_at = NOW()');
      expect(mockOrm.lastQuerySql).toContain(
        "((s.date + s.start_time) AT TIME ZONE 'Asia/Ho_Chi_Minh') > NOW()",
      );
      expect(mockOrm.lastQuerySql).toContain('b.schedule_id = $4');
      expect(mockOrm.lastQueryParams).toEqual([
        99,
        'Hệ thống tự động từ chối do lịch hẹn đã bị xóa',
        'Hệ thống tự động hủy do lịch hẹn đã bị xóa',
        30,
      ]);
    });

    it('should apply customerId, serviceId, and providerId filters when provided', async () => {
      await repository.updateOnForeignKeySetNull(5, 2, undefined, 20, 10);

      expect(mockOrm.queryCallsCount).toBe(1);
      expect(mockOrm.lastQuerySql).toContain('b.customer_id = $4');
      expect(mockOrm.lastQuerySql).toContain('s.service_id = $5');
      expect(mockOrm.lastQuerySql).toContain('srv.provider_id = $6');
      expect(mockOrm.lastQueryParams).toEqual([
        5,
        'Hệ thống tự động từ chối do nhà cung cấp đã bị xóa',
        'Hệ thống tự động hủy do nhà cung cấp đã bị xóa',
        2,
        20,
        10,
      ]);
    });
  });
});
