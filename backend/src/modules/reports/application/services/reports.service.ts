import { Injectable, BadRequestException } from '@nestjs/common';
import { ReportRepository } from '../../domain/repositories/report.repository.port';
import { BookingStatusFilter } from '../../domain/types';
import { BookingStatus } from '../../../bookings/domain/enums/booking-status.enum';
import {
  ReportStatusResult,
  ReportMonthlyRevenueResult,
  MonthlyRevenueItem,
} from '../dto';

@Injectable()
export class ReportsService {
  constructor(private readonly reportRepository: ReportRepository) {}

  /**
   * Báo cáo tổng hợp số lượng và tỷ lệ % phân bổ booking theo trạng thái (UC-12).
   */
  async getBookingsStatusReport(
    filter: BookingStatusFilter,
  ): Promise<ReportStatusResult> {
    if (filter.startDate && filter.endDate && filter.startDate > filter.endDate) {
      throw new BadRequestException(
        'Khoảng thời gian không hợp lệ (startDate > endDate)',
      );
    }

    const rawStats = await this.reportRepository.getBookingsCountByStatus(filter);

    const counts: Record<BookingStatus, number> = {
      [BookingStatus.PENDING]: 0,
      [BookingStatus.CONFIRMED]: 0,
      [BookingStatus.CANCELLED]: 0,
      [BookingStatus.REJECTED]: 0,
    };

    for (const item of rawStats) {
      if (counts[item.status] !== undefined) {
        counts[item.status] = item.count;
      }
    }

    const totalBookings =
      counts[BookingStatus.PENDING] +
      counts[BookingStatus.CONFIRMED] +
      counts[BookingStatus.CANCELLED] +
      counts[BookingStatus.REJECTED];

    const calcPercentage = (count: number): number => {
      if (totalBookings === 0) return 0;
      return Number(((count / totalBookings) * 100).toFixed(2));
    };

    return {
      filters: {
        startDate: filter.startDate ?? null,
        endDate: filter.endDate ?? null,
        serviceId: filter.serviceId ?? null,
      },
      summary: {
        totalBookings,
        byStatus: {
          [BookingStatus.PENDING]: {
            count: counts[BookingStatus.PENDING],
            percentage: calcPercentage(counts[BookingStatus.PENDING]),
          },
          [BookingStatus.CONFIRMED]: {
            count: counts[BookingStatus.CONFIRMED],
            percentage: calcPercentage(counts[BookingStatus.CONFIRMED]),
          },
          [BookingStatus.CANCELLED]: {
            count: counts[BookingStatus.CANCELLED],
            percentage: calcPercentage(counts[BookingStatus.CANCELLED]),
          },
          [BookingStatus.REJECTED]: {
            count: counts[BookingStatus.REJECTED],
            percentage: calcPercentage(counts[BookingStatus.REJECTED]),
          },
        },
      },
    };
  }

  /**
   * Báo cáo số lượng booking và doanh thu thực tế theo từng tháng trong năm (UC-12, BR-03).
   */
  async getMonthlyRevenueReport(year: number): Promise<ReportMonthlyRevenueResult> {
    if (!year || isNaN(year) || year < 1000 || year > 9999) {
      throw new BadRequestException('Năm không hợp lệ');
    }

    const monthlyRaws = await this.reportRepository.getMonthlyRevenue(year);

    const months: MonthlyRevenueItem[] = monthlyRaws.map((raw) => {
      const totalRevenue = Number(
        (raw.confirmedRevenue + raw.cancellationFeeRevenue).toFixed(2),
      );
      return {
        month: raw.month,
        totalBookings: raw.totalBookings,
        confirmedBookingsCount: raw.confirmedBookingsCount,
        customerCancelledBookingsCount: raw.customerCancelledBookingsCount,
        confirmedRevenue: raw.confirmedRevenue,
        cancellationFeeRevenue: raw.cancellationFeeRevenue,
        totalRevenue,
      };
    });

    const totalYearRevenue = Number(
      months.reduce((acc, m) => acc + m.totalRevenue, 0).toFixed(2),
    );

    const totalYearBookings = months.reduce(
      (acc, m) => acc + m.totalBookings,
      0,
    );

    return {
      year,
      totalYearRevenue,
      totalYearBookings,
      months,
    };
  }
}
