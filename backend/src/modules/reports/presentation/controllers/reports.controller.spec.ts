import { Test, TestingModule } from '@nestjs/testing';
import { ReportsController } from './reports.controller';
import { ReportsService } from '../../application/services/reports.service';
import { BookingStatusFilter } from '../../domain/types';
import {
  ReportMonthlyRevenueResult,
  ReportStatusResult,
} from '../../application/dto';

class MockReportsService {
  lastStatusFilter?: BookingStatusFilter;
  lastYearParam?: number;

  statusReportResult: ReportStatusResult = {
    filters: {
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      serviceId: 1,
    },
    summary: {
      totalBookings: 120,
      byStatus: {
        PENDING: { count: 15, percentage: 12.5 },
        CONFIRMED: { count: 80, percentage: 66.67 },
        CANCELLED: { count: 15, percentage: 12.5 },
        REJECTED: { count: 10, percentage: 8.33 },
      },
    },
  };

  monthlyRevenueResult: ReportMonthlyRevenueResult = {
    year: 2026,
    totalYearRevenue: 145200000,
    totalYearBookings: 850,
    months: [
      {
        month: 1,
        totalBookings: 70,
        confirmedBookingsCount: 60,
        customerCancelledBookingsCount: 5,
        confirmedRevenue: 12000000,
        cancellationFeeRevenue: 100000,
        totalRevenue: 12100000,
      },
    ],
  };

  async getBookingsStatusReport(
    filter: BookingStatusFilter,
  ): Promise<ReportStatusResult> {
    this.lastStatusFilter = filter;
    return this.statusReportResult;
  }

  async getMonthlyRevenueReport(
    year: number,
  ): Promise<ReportMonthlyRevenueResult> {
    this.lastYearParam = year;
    return this.monthlyRevenueResult;
  }
}

describe('ReportsController', () => {
  let controller: ReportsController;
  let mockService: MockReportsService;

  beforeEach(async () => {
    mockService = new MockReportsService();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReportsController],
      providers: [
        {
          provide: ReportsService,
          useValue: mockService,
        },
      ],
    }).compile();

    controller = module.get<ReportsController>(ReportsController);
  });

  describe('getBookingsByStatus', () => {
    it('chuyển tiếp query sang service và trả về báo cáo trạng thái booking', async () => {
      const query = {
        startDate: '2026-11-01',
        endDate: '2026-11-30',
        serviceId: 1,
      };

      const result = await controller.getBookingsByStatus(query);

      expect(mockService.lastStatusFilter).toEqual(query);
      expect(result).toEqual(mockService.statusReportResult);
    });
  });

  describe('getMonthlyRevenue', () => {
    it('chuyển tiếp year sang service và trả về báo cáo doanh thu 12 tháng', async () => {
      const query = { year: 2026 };

      const result = await controller.getMonthlyRevenue(query);

      expect(mockService.lastYearParam).toBe(2026);
      expect(result).toEqual(mockService.monthlyRevenueResult);
    });
  });
});
