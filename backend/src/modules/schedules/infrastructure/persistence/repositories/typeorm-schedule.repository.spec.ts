import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { TypeOrmScheduleRepository } from './typeorm-schedule.repository';
import { ScheduleOrmEntity } from '../entities/schedule.orm-entity';
import { ScheduleDetailDto } from '../../../domain/dto';
import { BookingStatus } from '../../../../bookings/domain/enums/booking-status.enum';
import { UserRole } from '../../../../users/domain/enums/user-role.enum';

class MockScheduleOrmRepository {
  findOneResult: ScheduleOrmEntity | null = null;
  findAndCountResult: [ScheduleOrmEntity[], number] = [[], 0];
  findResult: ScheduleOrmEntity[] = [];
  queryResult: unknown[] = [];
  queryCallsCount = 0;
  lastQuerySql?: string;
  lastQueryParams?: unknown[];
  lastFindOptions?: unknown;
  findCallsCount = 0;
  countByResult = 0;
  lastCountByWhere?: unknown;
  createdEntity?: Partial<ScheduleOrmEntity>;
  savedEntity?: ScheduleOrmEntity;
  deletedId?: number;

  async query(sql: string, parameters?: unknown[]): Promise<unknown[]> {
    this.queryCallsCount += 1;
    this.lastQuerySql = sql;
    this.lastQueryParams = parameters;
    return this.queryResult;
  }

  async findOne(): Promise<ScheduleOrmEntity | null> {
    return this.findOneResult;
  }

  async findAndCount(): Promise<[ScheduleOrmEntity[], number]> {
    return this.findAndCountResult;
  }

  async find(options?: unknown): Promise<ScheduleOrmEntity[]> {
    this.lastFindOptions = options;
    this.findCallsCount += 1;
    return this.findResult;
  }

  create(entity: Partial<ScheduleOrmEntity>): ScheduleOrmEntity {
    this.createdEntity = entity;
    const orm = new ScheduleOrmEntity();
    orm.id = 1;
    orm.serviceId = entity.serviceId!;
    orm.date = entity.date!;
    orm.startTime = entity.startTime!;
    orm.duration = entity.duration!;
    orm.totalSlots = entity.totalSlots!;
    orm.createdAt = new Date('2026-11-27T00:00:00.000Z');
    orm.updatedAt = new Date('2026-11-27T00:00:00.000Z');
    return orm;
  }

  async save(entity: ScheduleOrmEntity): Promise<ScheduleOrmEntity> {
    this.savedEntity = entity;
    return entity;
  }

  async delete(id: number): Promise<{ affected?: number }> {
    this.deletedId = id;
    return { affected: id === 999 ? 0 : 1 };
  }

  async countBy(where: unknown): Promise<number> {
    this.lastCountByWhere = where;
    return this.countByResult;
  }
}

describe('TypeOrmScheduleRepository', () => {
  let repository: TypeOrmScheduleRepository;
  let mockOrm: MockScheduleOrmRepository;

  beforeEach(async () => {
    mockOrm = new MockScheduleOrmRepository();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TypeOrmScheduleRepository,
        {
          provide: getRepositoryToken(ScheduleOrmEntity),
          useValue: mockOrm,
        },
      ],
    }).compile();

    repository = module.get<TypeOrmScheduleRepository>(TypeOrmScheduleRepository);
  });

  it('should be defined', () => {
    expect(repository).toBeDefined();
  });

  describe('findById', () => {
    it('should return null when schedule not found', async () => {
      mockOrm.queryResult = [];
      const result = await repository.findById(14);
      expect(mockOrm.lastQueryParams).toEqual([14]);
      expect(result).toBeNull();
    });

    it('should return ScheduleDetailDto with service, latest 5 bookings and bookedSlots for Staff/Admin', async () => {
      mockOrm.queryResult = [
        {
          id: 14,
          service_id: 5,
          date: '2026-11-28',
          start_time: '09:00:00',
          duration: 2,
          total_slots: 10,
          created_at: new Date('2026-11-26T00:00:00.000Z'),
          updated_at: new Date('2026-11-26T00:00:00.000Z'),
          services: {
            id: 5,
            provider_id: 1,
            name: 'Cầu lông',
            description: 'Sân chuẩn',
            price: '100000.00',
            created_at: '2026-11-25T00:00:00.000Z',
            updated_at: '2026-11-25T00:00:00.000Z',
          },
          bookings: [
            {
              id: 21,
              customer_id: 3,
              schedule_id: 14,
              quantity: 2,
              unit_price_snapshot: '100000.00',
              status: BookingStatus.CONFIRMED,
              side_note: 'Ghi chú',
              processed_by_id: 2,
              confirmed_at: '2026-11-27T01:00:00.000Z',
              cancelled_at: null,
              rejected_at: null,
              created_at: '2026-11-27T00:00:00.000Z',
              updated_at: '2026-11-27T01:00:00.000Z',
              customer_name: 'Nguyen Van A',
              customer_email: 'a@example.com',
            },
          ],
          booked_slots: '4',
        },
      ];

      const result = await repository.findById(14, {
        id: 1,
        role: UserRole.STAFF,
      });

      expect(mockOrm.lastQuerySql).toContain('booking_data.bookings AS bookings');
      expect(mockOrm.lastQuerySql).toContain('LIMIT 5');
      expect(mockOrm.lastQuerySql).not.toContain('b.customer_id = $2');
      expect(mockOrm.lastQuerySql).toContain('COALESCE(sum_data.booked_slots, 0) AS booked_slots');
      expect(mockOrm.lastQueryParams).toEqual([14]);
      expect(result).toBeInstanceOf(ScheduleDetailDto);
      expect(result?.id).toBe(14);
      expect(result?.serviceId).toBe(5);
      expect(result?.bookedSlots).toBe(4);
      expect(result?.service?.name).toBe('Cầu lông');
      expect(result?.service?.price).toBe(100000);
      expect(result?.bookings).toHaveLength(1);
      expect(result?.bookings?.[0]?.customer?.fullName).toBe('Nguyen Van A');
      expect(result?.bookings?.[0]?.customer?.email).toBe('a@example.com');
    });

    it('should preserve booking snapshot email when customer_id is null (deleted user)', async () => {
      mockOrm.queryResult = [
        {
          id: 14,
          service_id: 5,
          date: '2026-11-28',
          start_time: '09:00:00',
          duration: 2,
          total_slots: 10,
          created_at: '2026-11-26T00:00:00.000Z',
          updated_at: '2026-11-26T00:00:00.000Z',
          services: null,
          bookings: [
            {
              id: 22,
              customer_id: null,
              schedule_id: 14,
              quantity: 1,
              unit_price_snapshot: '100000.00',
              customer_email_snapshot: 'deleted-user@example.com',
              service_name_snapshot: 'Cầu lông',
              provider_name_snapshot: 'Pegasus',
              schedule_date_snapshot: '2026-11-28',
              cancellation_fee_ratio: '0.0000',
              status: BookingStatus.CANCELLED,
              side_note: 'Hệ thống tự động hủy',
              processed_by_id: 1,
              confirmed_at: '2026-11-27T01:00:00.000Z',
              cancelled_at: '2026-11-27T02:00:00.000Z',
              rejected_at: null,
              created_at: '2026-11-27T00:00:00.000Z',
              updated_at: '2026-11-27T02:00:00.000Z',
              customer_name: null,
              customer_email: null,
            },
          ],
          booked_slots: '0',
        },
      ];

      const result = await repository.findById(14, {
        id: 1,
        role: UserRole.STAFF,
      });

      expect(result?.bookings).toHaveLength(1);
      expect(result?.bookings?.[0]?.customerId).toBeNull();
      expect(result?.bookings?.[0]?.customer).toBeUndefined();
      expect(result?.bookings?.[0]?.customerEmailSnapshot).toBe(
        'deleted-user@example.com',
      );
    });

    it('should filter bookings by customer_id in SQL with LIMIT 1 when user is Customer', async () => {
      mockOrm.queryResult = [
        {
          id: 14,
          service_id: 5,
          date: '2026-11-28',
          start_time: '09:00:00',
          duration: 2,
          total_slots: 10,
          created_at: '2026-11-26T00:00:00.000Z',
          updated_at: '2026-11-26T00:00:00.000Z',
          services: null,
          bookings: [
            {
              id: 21,
              customer_id: 3,
              schedule_id: 14,
              quantity: 2,
              unit_price_snapshot: '100000.00',
              status: BookingStatus.CONFIRMED,
              side_note: null,
              processed_by_id: 2,
              confirmed_at: '2026-11-27T01:00:00.000Z',
              cancelled_at: null,
              rejected_at: null,
              created_at: '2026-11-27T00:00:00.000Z',
              updated_at: '2026-11-27T01:00:00.000Z',
              customer_name: 'Nguyen Van A',
              customer_email: 'a@example.com',
            },
          ],
          booked_slots: '6',
        },
      ];

      const result = await repository.findById(14, {
        id: 3,
        role: UserRole.CUSTOMER,
      });

      expect(mockOrm.lastQuerySql).toContain('booking_data.bookings AS bookings');
      expect(mockOrm.lastQuerySql).toContain('b.customer_id = $2');
      expect(mockOrm.lastQuerySql).toContain('LIMIT 1');
      expect(mockOrm.lastQueryParams).toEqual([14, 3]);
      expect(result?.bookedSlots).toBe(6);
      expect(result?.bookings).toHaveLength(1);
      expect(result?.bookings?.[0]?.customerId).toBe(3);
    });

    it('should skip booking_data lateral and return empty bookings for Guest', async () => {
      mockOrm.queryResult = [
        {
          id: 14,
          service_id: 5,
          date: new Date(2026, 10, 28),
          start_time: '09:00:00',
          duration: 2,
          total_slots: 10,
          created_at: '2026-11-26T00:00:00.000Z',
          updated_at: '2026-11-26T00:00:00.000Z',
          services: null,
          bookings: null,
          booked_slots: 0,
        },
      ];

      const result = await repository.findById(14);

      expect(mockOrm.lastQuerySql).not.toContain('booking_data');
      expect(mockOrm.lastQuerySql).toContain('NULL::json AS bookings');
      expect(mockOrm.lastQueryParams).toEqual([14]);
      expect(result).toBeInstanceOf(ScheduleDetailDto);
      expect(result?.date).toBe('2026-11-28');
      expect(result?.service).toBeUndefined();
      expect(result?.bookings).toEqual([]);
      expect(result?.bookedSlots).toBe(0);
    });
  });

  describe('findAll', () => {
    it('should query with filters and return schedules with count', async () => {
      const orm = new ScheduleOrmEntity();
      orm.id = 1;
      orm.serviceId = 5;
      orm.date = '2026-11-28';
      orm.startTime = '09:00:00';
      orm.duration = 2;
      orm.totalSlots = 10;
      orm.createdAt = new Date();
      orm.updatedAt = new Date();

      mockOrm.findAndCountResult = [[orm], 1];

      const [schedules, total] = await repository.findAll(
        1,
        10,
        5,
        '2026-11-28',
      );

      expect(total).toBe(1);
      expect(schedules).toHaveLength(1);
      expect(schedules[0].id).toBe(1);
    });

    it('should query with date range fromDate and toDate', async () => {
      mockOrm.findAndCountResult = [[], 0];

      const [schedules, total] = await repository.findAll(
        1,
        10,
        undefined,
        undefined,
        '2026-11-01',
        '2026-11-30',
      );

      expect(total).toBe(0);
      expect(schedules).toHaveLength(0);
    });

    it('should query with only fromDate or only toDate', async () => {
      mockOrm.findAndCountResult = [[], 0];

      await repository.findAll(1, 10, undefined, undefined, '2026-11-01');
      await repository.findAll(1, 10, undefined, undefined, undefined, '2026-11-30');

      expect(mockOrm.findAndCountResult[1]).toBe(0);
    });
  });

  describe('findTimeline', () => {
    it('should return empty array without calling ORM when serviceIds is empty', async () => {
      const result = await repository.findTimeline([], '2026-12-01', '2026-12-10');
      expect(result).toEqual([]);
      expect(mockOrm.queryCallsCount).toBe(0);
    });

    it('should query timeline without booking_data lateral when customerId is omitted', async () => {
      mockOrm.queryResult = [
        {
          id: 10,
          service_id: 2,
          date: '2026-12-05',
          start_time: '08:00:00',
          duration: 4,
          total_slots: 8,
          created_at: '2026-12-01T00:00:00.000Z',
          updated_at: '2026-12-01T00:00:00.000Z',
          services: {
            id: 2,
            provider_id: 1,
            name: 'Tennis VIP',
            description: null,
            price: '200000.00',
            created_at: '2026-12-01T00:00:00.000Z',
            updated_at: '2026-12-01T00:00:00.000Z',
          },
          bookings: null,
          booked_slots: '3',
        },
      ];

      const result = await repository.findTimeline(
        [1, 2],
        '2026-12-01',
        '2026-12-10',
      );

      expect(mockOrm.queryCallsCount).toBe(1);
      expect(mockOrm.lastQuerySql).not.toContain('booking_data');
      expect(mockOrm.lastQuerySql).toContain('NULL::json AS bookings');
      expect(mockOrm.lastQuerySql).toContain('s.service_id = ANY($3)');
      expect(mockOrm.lastQueryParams).toEqual([
        '2026-12-01 00:00:00',
        '2026-12-10',
        [1, 2],
      ]);
      expect(result).toHaveLength(1);
      expect(result[0]).toBeInstanceOf(ScheduleDetailDto);
      expect(result[0].id).toBe(10);
      expect(result[0].service?.name).toBe('Tennis VIP');
      expect(result[0].bookedSlots).toBe(3);
      expect(result[0].bookings).toEqual([]);
    });

    it('should query timeline with booking_data lateral LIMIT 1 when customerId is provided', async () => {
      mockOrm.queryResult = [
        {
          id: 10,
          service_id: 2,
          date: '2026-12-05',
          start_time: '08:00:00',
          duration: 4,
          total_slots: 8,
          created_at: '2026-12-01T00:00:00.000Z',
          updated_at: '2026-12-01T00:00:00.000Z',
          services: null,
          bookings: [
            {
              id: 55,
              customer_id: 7,
              schedule_id: 10,
              quantity: 2,
              unit_price_snapshot: '200000.00',
              status: BookingStatus.CONFIRMED,
              side_note: null,
              processed_by_id: 1,
              confirmed_at: '2026-12-02T00:00:00.000Z',
              cancelled_at: null,
              rejected_at: null,
              created_at: '2026-12-02T00:00:00.000Z',
              updated_at: '2026-12-02T00:00:00.000Z',
              customer_name: 'Khách A',
              customer_email: 'a@example.com',
            },
          ],
          booked_slots: '5',
        },
      ];

      const result = await repository.findTimeline(
        [1, 2],
        '2026-12-01',
        '2026-12-10',
        7,
      );

      expect(mockOrm.lastQuerySql).toContain('booking_data.bookings AS bookings');
      expect(mockOrm.lastQuerySql).toContain('b.customer_id = $4');
      expect(mockOrm.lastQuerySql).toContain('LIMIT 1');
      expect(mockOrm.lastQueryParams).toEqual([
        '2026-12-01 00:00:00',
        '2026-12-10',
        [1, 2],
        7,
      ]);
      expect(result).toHaveLength(1);
      expect(result[0].bookedSlots).toBe(5);
      expect(result[0].bookings).toHaveLength(1);
      expect(result[0].bookings?.[0]?.id).toBe(55);
      expect(result[0].bookings?.[0]?.customer?.fullName).toBe('Khách A');
    });
  });

  describe('create', () => {
    it('should create and save a new schedule returning ScheduleDetailDto', async () => {
      const result = await repository.create(5, '2026-11-28', '09:00:00', 2, 10);

      expect(mockOrm.createdEntity).toEqual({
        serviceId: 5,
        date: '2026-11-28',
        startTime: '09:00:00',
        duration: 2,
        totalSlots: 10,
      });
      expect(result).toBeInstanceOf(ScheduleDetailDto);
      expect(result.id).toBe(1);
      expect(result.serviceId).toBe(5);
      expect(result.bookedSlots).toBe(0);
      expect(result.bookings).toEqual([]);
    });
  });

  describe('update', () => {
    it('should return null when schedule to update is not found', async () => {
      mockOrm.findOneResult = null;
      const result = await repository.update(999, '10:00:00', 3, 15);
      expect(result).toBeNull();
    });

    it('should update fields and save schedule returning ScheduleDetailDto', async () => {
      const orm = new ScheduleOrmEntity();
      orm.id = 1;
      orm.serviceId = 5;
      orm.date = '2026-11-28';
      orm.startTime = '09:00:00';
      orm.duration = 2;
      orm.totalSlots = 10;
      mockOrm.findOneResult = orm;

      const result = await repository.update(1, '10:00:00', 3, 15);

      expect(result).toBeInstanceOf(ScheduleDetailDto);
      expect(result?.bookedSlots).toBe(0);
      expect(mockOrm.savedEntity?.startTime).toBe('10:00:00');
      expect(mockOrm.savedEntity?.duration).toBe(3);
      expect(mockOrm.savedEntity?.totalSlots).toBe(15);
    });
  });

  describe('delete', () => {
    it('should return true when delete is successful', async () => {
      const result = await repository.delete(1);
      expect(result).toBe(true);
      expect(mockOrm.deletedId).toBe(1);
    });

    it('should return false when no record was deleted', async () => {
      const result = await repository.delete(999);
      expect(result).toBe(false);
    });
  });

  describe('isScheduleOverlap', () => {
    it('should return true when countBy > 0 and build strict overlap query with start_time', async () => {
      mockOrm.countByResult = 1;

      const result = await repository.isScheduleOverlap(
        5,
        '2026-12-10 09:00:00',
        '2026-12-10 11:00:00',
      );

      expect(result).toBe(true);
      const where = mockOrm.lastCountByWhere as {
        serviceId: number;
        id?: unknown;
        date: {
          getSql: (alias: string) => string;
          objectLiteralParameters: Record<string, string>;
        };
      };
      expect(where.serviceId).toBe(5);
      expect(where.id).toBeUndefined();
      const sql = where.date.getSql('schedule');
      expect(sql).toContain('(schedule + start_time) < :toDateTime');
      expect(sql).toContain(
        "(schedule + start_time + (duration * INTERVAL '1 hour')) > :fromDateTime",
      );
      expect(where.date.objectLiteralParameters).toEqual({
        fromDateTime: '2026-12-10 09:00:00',
        toDateTime: '2026-12-10 11:00:00',
      });
    });

    it('should return false when countBy === 0 and apply excludeScheduleId filter', async () => {
      mockOrm.countByResult = 0;

      const result = await repository.isScheduleOverlap(
        5,
        '2026-12-10 09:00:00',
        '2026-12-10 11:00:00',
        42,
      );

      expect(result).toBe(false);
      const where = mockOrm.lastCountByWhere as { id?: unknown };
      expect(where.id).toBeDefined();
    });
  });
});
