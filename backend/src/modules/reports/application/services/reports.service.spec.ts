import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { ReportRepository } from '../../domain/repositories/report.repository.port';
import {
  BookingStatusFilter,
  BookingStatusStatItem,
  MonthlyRevenueRawItem,
} from '../../domain/types';
import { BookingStatus } from '../../../bookings/domain/enums/booking-status.enum';

class MockReportRepository extends ReportRepository {
  statusStatsResult: BookingStatusStatItem[] = [];
  monthlyRevenueResult: MonthlyRevenueRawItem[] = [];
  lastFilter?: BookingStatusFilter;
  lastYear?: number;

  async getBookingsCountByStatus(
    filter: BookingStatusFilter,
  ): Promise<BookingStatusStatItem[]> {
    this.lastFilter = filter;
    return this.statusStatsResult;
  }

  async getMonthlyRevenue(year: number): Promise<MonthlyRevenueRawItem[]> {
    this.lastYear = year;
    return this.monthlyRevenueResult;
  }
}

describe('ReportsService', () => {
  let service: ReportsService;
  let mockRepository: MockReportRepository;

  beforeEach(async () => {
    mockRepository = new MockReportRepository();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsService,
        {
          provide: ReportRepository,
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
  });

  describe('getBookingsStatusReport', () => {
    it('ném lỗi BadRequestException nếu startDate > endDate', async () => {
      await expect(
        service.getBookingsStatusReport({
          startDate: '2026-12-01',
          endDate: '2026-11-01',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('tính toán số lượng và tỷ lệ % phân bổ trạng thái chính xác', async () => {
      mockRepository.statusStatsResult = [
        { status: BookingStatus.PENDING, count: 15 },
        { status: BookingStatus.CONFIRMED, count: 80 },
        { status: BookingStatus.CANCELLED, count: 15 },
        { status: BookingStatus.REJECTED, count: 10 },
      ];

      const filter: BookingStatusFilter = {
        startDate: '2026-11-01',
        endDate: '2026-11-30',
        serviceId: 2,
      };

      const result = await service.getBookingsStatusReport(filter);

      expect(mockRepository.lastFilter).toEqual(filter);
      expect(result.filters).toEqual({
        startDate: '2026-11-01',
        endDate: '2026-11-30',
        serviceId: 2,
      });
      expect(result.summary.totalBookings).toBe(120);
      expect(result.summary.byStatus.PENDING).toEqual({
        count: 15,
        percentage: 12.5,
      });
      expect(result.summary.byStatus.CONFIRMED).toEqual({
        count: 80,
        percentage: 66.67,
      });
      expect(result.summary.byStatus.CANCELLED).toEqual({
        count: 15,
        percentage: 12.5,
      });
      expect(result.summary.byStatus.REJECTED).toEqual({
        count: 10,
        percentage: 8.33,
      });
    });

    it('xử lý đúng khi không có booking nào (tổng = 0)', async () => {
      mockRepository.statusStatsResult = [];

      const result = await service.getBookingsStatusReport({});

      expect(result.summary.totalBookings).toBe(0);
      expect(result.summary.byStatus.PENDING).toEqual({ count: 0, percentage: 0 });
      expect(result.summary.byStatus.CONFIRMED).toEqual({ count: 0, percentage: 0 });
      expect(result.summary.byStatus.CANCELLED).toEqual({ count: 0, percentage: 0 });
      expect(result.summary.byStatus.REJECTED).toEqual({ count: 0, percentage: 0 });
    });
  });

  describe('getMonthlyRevenueReport', () => {
    it('ném lỗi BadRequestException nếu năm không hợp lệ', async () => {
      await expect(service.getMonthlyRevenueReport(0)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.getMonthlyRevenueReport(999)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.getMonthlyRevenueReport(10000)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('tính toán doanh thu từng tháng và tổng năm chuẩn xác', async () => {
      const mockMonths: MonthlyRevenueRawItem[] = Array.from(
        { length: 12 },
        (_, i) => ({
          month: i + 1,
          totalBookings: 0,
          confirmedBookingsCount: 0,
          customerCancelledBookingsCount: 0,
          confirmedRevenue: 0,
          cancellationFeeRevenue: 0,
        }),
      );

      // Tháng 1: 60 confirmed (12M), 5 cancelled (100k)
      mockMonths[0] = {
        month: 1,
        totalBookings: 70,
        confirmedBookingsCount: 60,
        customerCancelledBookingsCount: 5,
        confirmedRevenue: 12000000,
        cancellationFeeRevenue: 100000,
      };

      // Tháng 2: 55 confirmed (11M), 6 cancelled (120k)
      mockMonths[1] = {
        month: 2,
        totalBookings: 65,
        confirmedBookingsCount: 55,
        customerCancelledBookingsCount: 6,
        confirmedRevenue: 11000000,
        cancellationFeeRevenue: 120000,
      };

      mockRepository.monthlyRevenueResult = mockMonths;

      const result = await service.getMonthlyRevenueReport(2026);

      expect(mockRepository.lastYear).toBe(2026);
      expect(result.year).toBe(2026);
      expect(result.totalYearBookings).toBe(135);
      expect(result.totalYearRevenue).toBe(23220000);
      expect(result.months).toHaveLength(12);

      expect(result.months[0]).toEqual({
        month: 1,
        totalBookings: 70,
        confirmedBookingsCount: 60,
        customerCancelledBookingsCount: 5,
        confirmedRevenue: 12000000,
        cancellationFeeRevenue: 100000,
        totalRevenue: 12100000,
      });

      expect(result.months[1]).toEqual({
        month: 2,
        totalBookings: 65,
        confirmedBookingsCount: 55,
        customerCancelledBookingsCount: 6,
        confirmedRevenue: 11000000,
        cancellationFeeRevenue: 120000,
        totalRevenue: 11120000,
      });

      expect(result.months[2].totalRevenue).toBe(0);
    });
  });
});
