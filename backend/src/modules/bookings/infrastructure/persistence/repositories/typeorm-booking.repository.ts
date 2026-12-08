import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import {
  BookingRepository,
  FindAllBookingsOptions,
} from '../../../domain/repositories/booking.repository.port';
import { Booking } from '../../../domain/entities/booking.entity';
import { BookingStatus } from '../../../domain/enums/booking-status.enum';
import { BookingOrmEntity } from '../entities/booking.orm-entity';
import { User } from '../../../../users/domain/entities/user.entity';
import { Schedule } from '../../../../schedules/domain/entities/schedule.entity';
import { Service } from '../../../../services/domain/entities/service.entity';
import { Provider } from '../../../../providers/domain/entities/provider.entity';
import {
  calculatePagination,
  convertToDomain,
} from '../../../../../common/utils';

@Injectable()
export class TypeOrmBookingRepository extends BookingRepository {
  constructor(
    @InjectRepository(BookingOrmEntity)
    private readonly bookingOrmRepository: Repository<BookingOrmEntity>,
  ) {
    super();
  }

  async findById(id: number): Promise<Booking | null> {
    const entity = await this.bookingOrmRepository.findOne({
      where: { id },
      relations: {
        customer: true,
        processedBy: true,
        schedule: {
          service: {
            provider: true,
          },
        },
      },
    });

    if (!entity) {
      return null;
    }

    return this.toDomain(entity);
  }

  async findByCustomerId(
    customerId: number,
    page: number = 1,
    limit: number = 10,
    status?: BookingStatus,
  ): Promise<[Booking[], number]> {
    const { skip, take } = calculatePagination(page, limit);
    const where: FindOptionsWhere<BookingOrmEntity> = { customerId };
    if (status) {
      where.status = status;
    }

    const [entities, total] = await this.bookingOrmRepository.findAndCount({
      skip,
      take,
      where,
      relations: {
        customer: true,
        processedBy: true,
        schedule: {
          service: {
            provider: true,
          },
        },
      },
      order: { createdAt: 'DESC' },
    });

    return [entities.map((e) => this.toDomain(e)), total];
  }

  async findAll(
    options: FindAllBookingsOptions = {},
  ): Promise<[Booking[], number]> {
    const { page = 1, limit = 10, status, serviceId, customerId, date } = options;
    const { skip, take } = calculatePagination(page, limit);

    const qb = this.bookingOrmRepository
      .createQueryBuilder('booking')
      .leftJoinAndSelect('booking.customer', 'customer')
      .leftJoinAndSelect('booking.processedBy', 'processedBy')
      .leftJoinAndSelect('booking.schedule', 'schedule')
      .leftJoinAndSelect('schedule.service', 'service')
      .leftJoinAndSelect('service.provider', 'provider');

    if (status) {
      qb.andWhere('booking.status = :status', { status });
    }
    if (customerId) {
      qb.andWhere('booking.customerId = :customerId', { customerId });
    }
    if (serviceId) {
      qb.andWhere('schedule.serviceId = :serviceId', { serviceId });
    }
    if (date) {
      qb.andWhere('schedule.date = :date', { date });
    }

    qb.orderBy('booking.createdAt', 'DESC').skip(skip).take(take);

    const [entities, total] = await qb.getManyAndCount();
    return [entities.map((e) => this.toDomain(e)), total];
  }

  async countBookedSlotsByScheduleId(scheduleId: number): Promise<number> {
    const result = await this.bookingOrmRepository
      .createQueryBuilder('booking')
      .select('COALESCE(SUM(booking.quantity), 0)', 'total')
      .where('booking.schedule_id = :scheduleId', { scheduleId })
      .andWhere('booking.status IN (:...statuses)', {
        statuses: [BookingStatus.PENDING, BookingStatus.CONFIRMED],
      })
      .getRawOne<{ total: string | number }>();

    return Number(result?.total ?? 0);
  }

  async create(bookingData: Partial<Booking>): Promise<Booking> {
    const entity = this.bookingOrmRepository.create({
      customerId: bookingData.customerId ?? null,
      scheduleId: bookingData.scheduleId ?? null,
      quantity: bookingData.quantity ?? 1,
      unitPriceSnapshot: bookingData.unitPriceSnapshot,
      customerEmailSnapshot: bookingData.customerEmailSnapshot ?? '',
      serviceNameSnapshot: bookingData.serviceNameSnapshot ?? '',
      providerNameSnapshot: bookingData.providerNameSnapshot ?? '',
      scheduleDateSnapshot: bookingData.scheduleDateSnapshot ?? '',
      cancellationFeeRatio: bookingData.cancellationFeeRatio ?? 0,
      status: bookingData.status ?? BookingStatus.PENDING,
      sideNote: bookingData.sideNote ?? null,
      processedById: bookingData.processedById ?? null,
      confirmedAt: bookingData.confirmedAt ?? null,
      cancelledAt: bookingData.cancelledAt ?? null,
      rejectedAt: bookingData.rejectedAt ?? null,
    });

    const saved = await this.bookingOrmRepository.save(entity);
    const reloaded = await this.findById(saved.id);
    return reloaded ?? this.toDomain(saved);
  }

  async update(id: number, data: Partial<Booking>): Promise<Booking | null> {
    const entity = await this.bookingOrmRepository.findOne({ where: { id } });
    if (!entity) {
      return null;
    }

    if (data.status !== undefined) entity.status = data.status;
    if (data.sideNote !== undefined) entity.sideNote = data.sideNote;
    if (data.processedById !== undefined) entity.processedById = data.processedById;
    if (data.confirmedAt !== undefined) entity.confirmedAt = data.confirmedAt;
    if (data.cancelledAt !== undefined) entity.cancelledAt = data.cancelledAt;
    if (data.rejectedAt !== undefined) entity.rejectedAt = data.rejectedAt;
    if (data.cancellationFeeRatio !== undefined) {
      entity.cancellationFeeRatio = data.cancellationFeeRatio;
    }

    await this.bookingOrmRepository.save(entity);
    return this.findById(id);
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.bookingOrmRepository.delete(id);
    return (result.affected ?? 0) > 0;
  }

  async updateOnForeignKeySetNull(
    processedById: number | null,
    customerId?: number,
    scheduleId?: number,
    serviceId?: number,
    providerId?: number,
  ): Promise<void> {
    const conditions: string[] = [];
    const targetLabel = this.resolveParentDeleteLabel(
      customerId,
      scheduleId,
      serviceId,
      providerId,
    );
    const params: unknown[] = [
      processedById ?? null,
      `Hệ thống tự động từ chối do ${targetLabel} đã bị xóa`,
      `Hệ thống tự động hủy do ${targetLabel} đã bị xóa`,
    ];

    if (customerId != null) {
      params.push(customerId);
      conditions.push(`b.customer_id = $${params.length}`);
    }
    if (scheduleId != null) {
      params.push(scheduleId);
      conditions.push(`b.schedule_id = $${params.length}`);
    }
    if (serviceId != null) {
      params.push(serviceId);
      conditions.push(`s.service_id = $${params.length}`);
    }
    if (providerId != null) {
      params.push(providerId);
      conditions.push(`srv.provider_id = $${params.length}`);
    }

    if (conditions.length === 0) {
      return;
    }

    const sql = `
      UPDATE bookings b
      SET
        processed_by_id = $1,
        side_note = CASE
          WHEN b.side_note IS NOT NULL AND BTRIM(b.side_note) <> ''
            THEN b.side_note || E'\\n' || (
              CASE WHEN b.status = 'PENDING' THEN $2::text ELSE $3::text END
            )
          ELSE (
            CASE WHEN b.status = 'PENDING' THEN $2::text ELSE $3::text END
          )
        END,
        cancellation_fee_ratio = 0.0,
        status = CASE
          WHEN b.status = 'PENDING' THEN 'REJECTED'::public.booking_status
          ELSE 'CANCELLED'::public.booking_status
        END,
        rejected_at = CASE
          WHEN b.status = 'PENDING' THEN NOW()
          ELSE b.rejected_at
        END,
        cancelled_at = CASE
          WHEN b.status = 'CONFIRMED' THEN NOW()
          ELSE b.cancelled_at
        END,
        updated_at = NOW()
      FROM schedules s
      INNER JOIN services srv ON srv.id = s.service_id
      WHERE s.id = b.schedule_id
        AND (
          b.status = 'PENDING'
          OR (
            b.status = 'CONFIRMED'
            AND ((s.date + s.start_time) AT TIME ZONE 'Asia/Ho_Chi_Minh') > NOW()
          )
        )
        AND ${conditions.join(' AND ')}
    `;

    await this.bookingOrmRepository.query(sql, params);
  }

  private resolveParentDeleteLabel(
    customerId?: number,
    scheduleId?: number,
    serviceId?: number,
    providerId?: number,
  ): string {
    if (providerId != null) return 'nhà cung cấp';
    if (serviceId != null) return 'dịch vụ';
    if (scheduleId != null) return 'lịch hẹn';
    if (customerId != null) return 'tài khoản khách hàng';
    return 'dữ liệu liên kết';
  }

  private toDomain(entity: BookingOrmEntity): Booking {
    const booking = convertToDomain(Booking, entity);
    booking.customer = entity.customer
      ? convertToDomain(User, entity.customer)
      : undefined;
    booking.processedBy = entity.processedBy
      ? convertToDomain(User, entity.processedBy)
      : undefined;
    if (entity.schedule) {
      booking.schedule = convertToDomain(Schedule, entity.schedule);
      if (entity.schedule.service) {
        booking.schedule.service = convertToDomain(
          Service,
          entity.schedule.service,
        );
        if (entity.schedule.service.provider) {
          booking.schedule.service.provider = convertToDomain(
            Provider,
            entity.schedule.service.provider,
          );
        }
      }
    } else {
      booking.schedule = undefined;
    }
    return booking;
  }
}
