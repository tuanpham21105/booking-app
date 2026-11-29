import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ReportRepository } from '../../../domain/repositories/report.repository.port';
import {
  BookingStatusFilter,
  BookingStatusStatItem,
  MonthlyRevenueRawItem,
} from '../../../domain/types';
import { BookingOrmEntity } from '../../../../bookings/infrastructure/persistence/entities/booking.orm-entity';
import { BookingStatus, CancelledByRole } from '../../../../bookings/domain/enums';

@Injectable()
export class TypeOrmReportRepository extends ReportRepository {
  constructor(
    @InjectRepository(BookingOrmEntity)
    private readonly bookingOrmRepository: Repository<BookingOrmEntity>,
  ) {
    super();
  }

  /**
   * Thống kê số lượng booking theo từng trạng thái dựa trên bộ lọc ngày tạo booking và dịch vụ (UC-12).
   */
  async getBookingsCountByStatus(
    filter: BookingStatusFilter,
  ): Promise<BookingStatusStatItem[]> {
    const qb = this.bookingOrmRepository
      .createQueryBuilder('booking')
      .select('booking.status', 'status')
      .addSelect('COUNT(booking.id)', 'count');

    if (filter.startDate) {
      qb.andWhere('booking.createdAt >= :startDate', {
        startDate: `${filter.startDate} 00:00:00`,
      });
    }

    if (filter.endDate) {
      qb.andWhere('booking.createdAt <= :endDate', {
        endDate: `${filter.endDate} 23:59:59.999`,
      });
    }

    if (filter.serviceId) {
      qb.innerJoin('booking.schedule', 'schedule').andWhere(
        'schedule.serviceId = :serviceId',
        { serviceId: filter.serviceId },
      );
    }

    qb.groupBy('booking.status');

    const rawResults = await qb.getRawMany<{
      status: BookingStatus;
      count: string | number;
    }>();

    return rawResults.map((row) => ({
      status: row.status,
      count: Number(row.count) || 0,
    }));
  }

  /**
   * Thống kê số lượng booking và doanh thu theo 12 tháng của năm đã chọn (UC-12, BR-03).
   * - Doanh thu xác nhận tính theo created_at.
   * - Phí hủy 10% tính theo tháng phát sinh thao tác hủy cancelled_at.
   */
  async getMonthlyRevenue(year: number): Promise<MonthlyRevenueRawItem[]> {
    const creationsQb = this.bookingOrmRepository
      .createQueryBuilder('booking')
      .select('EXTRACT(MONTH FROM booking.createdAt)', 'month')
      .addSelect('COUNT(booking.id)', 'total_bookings')
      .addSelect(
        `COUNT(CASE WHEN booking.status = :confirmedStatus THEN 1 END)`,
        'confirmed_bookings_count',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN booking.status = :confirmedStatus THEN (booking.unitPriceSnapshot * booking.quantity) ELSE 0 END), 0)`,
        'confirmed_revenue',
      )
      .where('EXTRACT(YEAR FROM booking.createdAt) = :year', {
        year,
        confirmedStatus: BookingStatus.CONFIRMED,
      })
      .groupBy('EXTRACT(MONTH FROM booking.createdAt)');

    const cancellationsQb = this.bookingOrmRepository
      .createQueryBuilder('booking')
      .select('EXTRACT(MONTH FROM booking.cancelledAt)', 'month')
      .addSelect('COUNT(booking.id)', 'customer_cancelled_bookings_count')
      .addSelect(
        `COALESCE(SUM(booking.unitPriceSnapshot * booking.quantity * 0.1), 0)`,
        'cancellation_fee_revenue',
      )
      .where('EXTRACT(YEAR FROM booking.cancelledAt) = :year', { year })
      .andWhere('booking.status = :cancelledStatus', {
        cancelledStatus: BookingStatus.CANCELLED,
      })
      .andWhere('booking.cancelledByRole = :customerRole', {
        customerRole: CancelledByRole.CUSTOMER,
      })
      .andWhere('booking.confirmedAt IS NOT NULL')
      .groupBy('EXTRACT(MONTH FROM booking.cancelledAt)');

    const [creationsRaw, cancellationsRaw] = await Promise.all([
      creationsQb.getRawMany<{
        month: string | number;
        total_bookings: string | number;
        confirmed_bookings_count: string | number;
        confirmed_revenue: string | number;
      }>(),
      cancellationsQb.getRawMany<{
        month: string | number;
        customer_cancelled_bookings_count: string | number;
        cancellation_fee_revenue: string | number;
      }>(),
    ]);

    const creationsMap = new Map<
      number,
      {
        totalBookings: number;
        confirmedBookingsCount: number;
        confirmedRevenue: number;
      }
    >();

    for (const row of creationsRaw) {
      const month = Number(row.month);
      creationsMap.set(month, {
        totalBookings: Number(row.total_bookings) || 0,
        confirmedBookingsCount: Number(row.confirmed_bookings_count) || 0,
        confirmedRevenue: Number(Number(row.confirmed_revenue || 0).toFixed(2)),
      });
    }

    const cancellationsMap = new Map<
      number,
      {
        customerCancelledBookingsCount: number;
        cancellationFeeRevenue: number;
      }
    >();

    for (const row of cancellationsRaw) {
      const month = Number(row.month);
      cancellationsMap.set(month, {
        customerCancelledBookingsCount:
          Number(row.customer_cancelled_bookings_count) || 0,
        cancellationFeeRevenue: Number(
          Number(row.cancellation_fee_revenue || 0).toFixed(2),
        ),
      });
    }

    const results: MonthlyRevenueRawItem[] = [];
    for (let month = 1; month <= 12; month++) {
      const creation = creationsMap.get(month);
      const cancellation = cancellationsMap.get(month);

      results.push({
        month,
        totalBookings: creation?.totalBookings ?? 0,
        confirmedBookingsCount: creation?.confirmedBookingsCount ?? 0,
        customerCancelledBookingsCount:
          cancellation?.customerCancelledBookingsCount ?? 0,
        confirmedRevenue: creation?.confirmedRevenue ?? 0,
        cancellationFeeRevenue: cancellation?.cancellationFeeRevenue ?? 0,
      });
    }

    return results;
  }
}
