import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { TypeOrmReportRepository } from './typeorm-report.repository';
import { BookingOrmEntity } from '../../../../bookings/infrastructure/persistence/entities/booking.orm-entity';
import { BookingStatus } from '../../../../bookings/domain/enums';

class MockQueryBuilder {
  selectArgs: any[] = [];
  addSelectArgs: any[] = [];
  whereArgs: any[] = [];
  andWhereArgs: any[] = [];
  innerJoinArgs: any[] = [];
  groupByArgs: any[] = [];
  rawManyResult: any[] = [];

  select(selection: any, alias?: string): this {
    this.selectArgs.push({ selection, alias });
    return this;
  }

  addSelect(selection: any, alias?: string): this {
    this.addSelectArgs.push({ selection, alias });
    return this;
  }

  where(condition: any, parameters?: any): this {
    this.whereArgs.push({ condition, parameters });
    return this;
  }

  andWhere(condition: any, parameters?: any): this {
    this.andWhereArgs.push({ condition, parameters });
    return this;
  }

  innerJoin(entityOrProperty: any, alias?: string): this {
    this.innerJoinArgs.push({ entityOrProperty, alias });
    return this;
  }

  groupBy(groupBy: string): this {
    this.groupByArgs.push(groupBy);
    return this;
  }

  async getRawMany<T = any>(): Promise<T[]> {
    return this.rawManyResult as T[];
  }
}

class MockBookingOrmRepository {
  mockQb = new MockQueryBuilder();
  queueQbs: MockQueryBuilder[] = [];

  createQueryBuilder(_alias: string): MockQueryBuilder {
    if (this.queueQbs.length > 0) {
      return this.queueQbs.shift()!;
    }
    return this.mockQb;
  }
}

describe('TypeOrmReportRepository', () => {
  let repository: TypeOrmReportRepository;
  let mockOrmRepository: MockBookingOrmRepository;

  beforeEach(async () => {
    mockOrmRepository = new MockBookingOrmRepository();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TypeOrmReportRepository,
        {
          provide: getRepositoryToken(BookingOrmEntity),
          useValue: mockOrmRepository,
        },
      ],
    }).compile();

    repository = module.get<TypeOrmReportRepository>(TypeOrmReportRepository);
  });

  describe('getBookingsCountByStatus', () => {
    it('thống kê số lượng booking theo trạng thái không có filter', async () => {
      mockOrmRepository.mockQb.rawManyResult = [
        { status: BookingStatus.CONFIRMED, count: '10' },
        { status: BookingStatus.PENDING, count: '5' },
      ];

      const result = await repository.getBookingsCountByStatus({});

      expect(mockOrmRepository.mockQb.groupByArgs).toContain('booking.status');
      expect(result).toEqual([
        { status: BookingStatus.CONFIRMED, count: 10 },
        { status: BookingStatus.PENDING, count: 5 },
      ]);
    });

    it('áp dụng điều kiện lọc startDate, endDate và serviceId', async () => {
      mockOrmRepository.mockQb.rawManyResult = [
        { status: BookingStatus.CANCELLED, count: '2' },
      ];

      const result = await repository.getBookingsCountByStatus({
        startDate: '2026-11-01',
        endDate: '2026-11-30',
        serviceId: 3,
      });

      expect(mockOrmRepository.mockQb.andWhereArgs).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            condition: 'booking.createdAt >= :startDate',
            parameters: { startDate: '2026-11-01 00:00:00' },
          }),
          expect.objectContaining({
            condition: 'booking.createdAt <= :endDate',
            parameters: { endDate: '2026-11-30 23:59:59.999' },
          }),
          expect.objectContaining({
            condition: 'schedule.serviceId = :serviceId',
            parameters: { serviceId: 3 },
          }),
        ]),
      );
      expect(mockOrmRepository.mockQb.innerJoinArgs).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            entityOrProperty: 'booking.schedule',
            alias: 'schedule',
          }),
        ]),
      );
      expect(result).toEqual([{ status: BookingStatus.CANCELLED, count: 2 }]);
    });
  });

  describe('getMonthlyRevenue', () => {
    it('tổng hợp doanh thu 12 tháng với dữ liệu tạo và dữ liệu hủy', async () => {
      const creationsQb = new MockQueryBuilder();
      creationsQb.rawManyResult = [
        {
          month: 1,
          total_bookings: '70',
          confirmed_bookings_count: '60',
          confirmed_revenue: '12000000.00',
        },
        {
          month: 2,
          total_bookings: '50',
          confirmed_bookings_count: '40',
          confirmed_revenue: '8000000.00',
        },
      ];

      const cancellationsQb = new MockQueryBuilder();
      cancellationsQb.rawManyResult = [
        {
          month: 1,
          customer_cancelled_bookings_count: '5',
          cancellation_fee_revenue: '100000.00',
        },
        {
          month: 3,
          customer_cancelled_bookings_count: '2',
          cancellation_fee_revenue: '50000.00',
        },
      ];

      mockOrmRepository.queueQbs = [creationsQb, cancellationsQb];

      const results = await repository.getMonthlyRevenue(2026);

      expect(results).toHaveLength(12);
      expect(cancellationsQb.addSelectArgs).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            selection:
              'COALESCE(SUM(booking.unitPriceSnapshot * booking.quantity * booking.cancellationFeeRatio), 0)',
            alias: 'cancellation_fee_revenue',
          }),
        ]),
      );
      expect(cancellationsQb.andWhereArgs).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            condition: 'booking.cancellationFeeRatio > 0',
          }),
        ]),
      );

      // Tháng 1: có cả doanh thu xác nhận và phí hủy
      expect(results[0]).toEqual({
        month: 1,
        totalBookings: 70,
        confirmedBookingsCount: 60,
        customerCancelledBookingsCount: 5,
        confirmedRevenue: 12000000,
        cancellationFeeRevenue: 100000,
      });

      // Tháng 2: có booking tạo, không có phí hủy
      expect(results[1]).toEqual({
        month: 2,
        totalBookings: 50,
        confirmedBookingsCount: 40,
        customerCancelledBookingsCount: 0,
        confirmedRevenue: 8000000,
        cancellationFeeRevenue: 0,
      });

      // Tháng 3: không có booking tạo trong tháng 3, nhưng có phí hủy phát sinh trong tháng 3
      expect(results[2]).toEqual({
        month: 3,
        totalBookings: 0,
        confirmedBookingsCount: 0,
        customerCancelledBookingsCount: 2,
        confirmedRevenue: 0,
        cancellationFeeRevenue: 50000,
      });

      // Tháng 12: không có dữ liệu nào
      expect(results[11]).toEqual({
        month: 12,
        totalBookings: 0,
        confirmedBookingsCount: 0,
        customerCancelledBookingsCount: 0,
        confirmedRevenue: 0,
        cancellationFeeRevenue: 0,
      });
    });
  });
});
