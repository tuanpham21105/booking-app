import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  FindOptionsWhere,
  LessThanOrEqual,
  Not,
  Raw,
  Repository,
} from 'typeorm';
import {
  ScheduleFindByIdUser,
  ScheduleRepository,
} from '../../../domain/repositories/schedule.repository.port';
import { UserRole } from '../../../../users/domain/enums/user-role.enum';
import { ScheduleDetailDto } from '../../../domain/dto';
import { Schedule } from '../../../domain/entities/schedule.entity';
import { Service } from '../../../../services/domain/entities/service.entity';
import { Booking } from '../../../../bookings/domain/entities/booking.entity';
import { User } from '../../../../users/domain/entities/user.entity';
import { ScheduleOrmEntity } from '../entities/schedule.orm-entity';
import { ScheduleDetailRowDto } from '../dto';
import {
  calculatePagination,
  convertToDomain,
} from '../../../../../common/utils';

@Injectable()
export class TypeOrmScheduleRepository extends ScheduleRepository {
  constructor(
    @InjectRepository(ScheduleOrmEntity)
    private readonly scheduleOrmRepository: Repository<ScheduleOrmEntity>,
  ) {
    super();
  }

  /**
   * Lấy thông tin Schedule theo ID kèm Service, danh sách Booking theo phân quyền (BR-06)
   * và tổng số chỗ đã đặt (booked_slots) qua PostgreSQL LEFT JOIN LATERAL.
   * - CUSTOMER: lọc customer_id = $2 ngay trong SQL, LIMIT 1 (1 booking mới nhất).
   * - STAFF / ADMIN: tối đa 5 booking gần nhất.
   * - Guest: không query bookings (trả về []).
   */
  async findById(
    id: number,
    user?: ScheduleFindByIdUser,
  ): Promise<ScheduleDetailDto | null> {
    const isStaffOrAdmin =
      user?.role === UserRole.STAFF || user?.role === UserRole.ADMIN;
    const isCustomer =
      user?.role === UserRole.CUSTOMER && user.id != null;
    const shouldLoadBookings = isStaffOrAdmin || isCustomer;

    const bookingWhereClause = isCustomer
      ? 'WHERE b.schedule_id = s.id AND b.customer_id = $2'
      : 'WHERE b.schedule_id = s.id';
    const bookingLimit = isCustomer ? 'LIMIT 1' : 'LIMIT 5';

    const sql = `
      SELECT
        s.*,
        row_to_json(srv) AS services,
        row_to_json(p) AS provider,
        ${shouldLoadBookings ? 'booking_data.bookings AS bookings,' : 'NULL::json AS bookings,'}
        COALESCE(sum_data.booked_slots, 0) AS booked_slots
      FROM schedules s
      LEFT JOIN services srv
        ON srv.id = s.service_id
      LEFT JOIN providers p
        ON p.id = srv.provider_id
      ${
        shouldLoadBookings
          ? `LEFT JOIN LATERAL (
        SELECT json_agg(b ORDER BY b.created_at DESC) AS bookings
        FROM (
          SELECT
            b.*,
            u.full_name AS customer_name,
            u.email AS customer_email
          FROM bookings b
          LEFT JOIN users u
            ON u.id = b.customer_id
          ${bookingWhereClause}
          ORDER BY b.created_at DESC
          ${bookingLimit}
        ) b
      ) booking_data ON true`
          : ''
      }
      LEFT JOIN LATERAL (
        SELECT
          SUM(b.quantity) AS booked_slots
        FROM bookings b
        WHERE b.schedule_id = s.id AND b.status IN ('CONFIRMED', 'PENDING')
      ) sum_data ON true
      WHERE s.id = $1
    `;

    const params: unknown[] = isCustomer ? [id, user.id] : [id];
    const rows = (await this.scheduleOrmRepository.query(
      sql,
      params,
    )) as ScheduleDetailRowDto[];

    if (rows.length === 0) {
      return null;
    }

    return ScheduleDetailRowDto.toDomain(rows[0]);
  }

  async findAll(
    page: number = 1,
    limit: number = 10,
    serviceId?: number,
    date?: string,
    fromDate?: string,
    toDate?: string,
  ): Promise<[Schedule[], number]> {
    const { skip, take } = calculatePagination(page, limit);

    const where: FindOptionsWhere<ScheduleOrmEntity> = {};

    if (serviceId !== undefined) {
      where.serviceId = serviceId;
    }

    if (date !== undefined) {
      where.date = Raw(
        (alias) =>
          `(${alias} <= :dateEnd AND (${alias} + start_time + (duration * INTERVAL '1 hour')) >= :dateStart)`,
        { dateStart: `${date} 00:00:00`, dateEnd: date },
      );
    } else if (fromDate !== undefined && toDate !== undefined) {
      where.date = this.buildDateRangeFilter(fromDate, toDate);
    } else if (fromDate !== undefined) {
      where.date = Raw(
        (alias) =>
          `(${alias} + start_time + (duration * INTERVAL '1 hour')) >= :fromDateStart`,
        { fromDateStart: `${fromDate} 00:00:00` },
      );
    } else if (toDate !== undefined) {
      where.date = LessThanOrEqual(toDate);
    }

    const [entities, total] = await this.scheduleOrmRepository.findAndCount({
      skip,
      take,
      ...(Object.keys(where).length > 0 ? { where } : {}),
      relations: {
        service: true,
        bookings: {
          customer: true,
        },
      },
      order: { date: 'ASC', startTime: 'ASC' },
    });

    const schedules = entities.map((entity) => this.toDomain(entity));
    return [schedules, total];
  }

  /**
   * Lấy toàn bộ lịch hẹn giao thoa trong khoảng [fromDate, toDate] thuộc danh sách serviceIds
   * qua PostgreSQL LEFT JOIN LATERAL (chỉ lấy tối đa 1 booking mới nhất nếu có customerId).
   */
  async findTimeline(
    serviceIds: number[],
    fromDate: string,
    toDate: string,
    customerId?: number,
  ): Promise<ScheduleDetailDto[]> {
    if (serviceIds.length === 0) {
      return [];
    }

    const fromDateTime = `${fromDate} 00:00:00`;
    const hasCustomer = customerId !== undefined;

    const sql = `
      SELECT
        s.*,
        row_to_json(srv) AS services,
        ${hasCustomer ? 'booking_data.bookings AS bookings,' : 'NULL::json AS bookings,'}
        COALESCE(sum_data.booked_slots, 0) AS booked_slots
      FROM schedules s
      LEFT JOIN services srv
        ON srv.id = s.service_id
      ${
        hasCustomer
          ? `LEFT JOIN LATERAL (
        SELECT json_agg(b ORDER BY b.created_at DESC) AS bookings
        FROM (
          SELECT
            b.*,
            u.full_name AS customer_name,
            u.email AS customer_email
          FROM bookings b
          LEFT JOIN users u
            ON u.id = b.customer_id
          WHERE b.schedule_id = s.id AND b.customer_id = $4
          ORDER BY b.created_at DESC
          LIMIT 1
        ) b
      ) booking_data ON true`
          : ''
      }
      LEFT JOIN LATERAL (
        SELECT
          SUM(b.quantity) AS booked_slots
        FROM bookings b
        WHERE b.schedule_id = s.id AND b.status IN ('CONFIRMED', 'PENDING')
      ) sum_data ON true
      WHERE s.date <= $2
        AND (s.date + s.start_time + (s.duration * INTERVAL '1 hour')) >= $1
        AND s.service_id = ANY($3)
      ORDER BY s.date ASC NULLS LAST, s.start_time ASC NULLS LAST
    `;

    const params: unknown[] = hasCustomer
      ? [fromDateTime, toDate, serviceIds, customerId]
      : [fromDateTime, toDate, serviceIds];

    const rows = (await this.scheduleOrmRepository.query(
      sql,
      params,
    )) as ScheduleDetailRowDto[];

    return rows.map((row) => ScheduleDetailRowDto.toDomain(row));
  }

  private buildDateRangeFilter(fromDate: string, toDate: string) {
    return Raw(
      (alias) =>
        `(${alias} <= :toDate AND (${alias} + start_time + (duration * INTERVAL '1 hour')) >= :fromDateStart)`,
      { fromDateStart: `${fromDate} 00:00:00`, toDate },
    );
  }

  async create(
    serviceId: number,
    date: string,
    startTime: string,
    duration: number,
    totalSlots: number,
  ): Promise<ScheduleDetailDto> {
    const entity = this.scheduleOrmRepository.create({
      serviceId,
      date,
      startTime,
      duration,
      totalSlots,
    });

    const saved = await this.scheduleOrmRepository.save(entity);
    return new ScheduleDetailDto(
      saved.serviceId,
      saved.date,
      saved.startTime,
      Number(saved.duration),
      Number(saved.totalSlots),
      0,
      saved.id,
      saved.createdAt,
      saved.updatedAt,
      undefined,
      [],
    );
  }

  async update(
    id: number,
    startTime?: string,
    duration?: number,
    totalSlots?: number,
  ): Promise<ScheduleDetailDto | null> {
    const entity = await this.scheduleOrmRepository.findOne({
      where: { id },
      relations: {
        service: true,
        bookings: {
          customer: true,
        },
      },
    });

    if (!entity) {
      return null;
    }

    if (startTime !== undefined) {
      entity.startTime = startTime;
    }
    if (duration !== undefined) {
      entity.duration = duration;
    }
    if (totalSlots !== undefined) {
      entity.totalSlots = totalSlots;
    }

    const saved = await this.scheduleOrmRepository.save(entity);
    const domain = this.toDomain(saved);

    return new ScheduleDetailDto(
      domain.serviceId,
      domain.date,
      domain.startTime,
      domain.duration,
      domain.totalSlots,
      0,
      domain.id,
      domain.createdAt,
      domain.updatedAt,
      domain.service,
      domain.bookings,
    );
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.scheduleOrmRepository.delete(id);
    return (result.affected ?? 0) > 0;
  }

  private toDomain(entity: ScheduleOrmEntity): Schedule {
    const schedule = convertToDomain(Schedule, entity);
    if (entity.service) {
      schedule.service = convertToDomain(Service, entity.service);
    }
    if (entity.bookings) {
      schedule.bookings = entity.bookings.map((b) => {
        const booking = convertToDomain(Booking, b);
        if (b.customer) {
          booking.customer = convertToDomain(User, b.customer);
        }
        return booking;
      });
    }
    return schedule;
  }

  // DateTime format: yyyy-MM-dd HH:mm:ss
  async isScheduleOverlap(
    serviceId: number,
    fromDateTime: string,
    toDateTime: string,
    excludeScheduleId?: number,
  ): Promise<boolean> {
    const where: FindOptionsWhere<ScheduleOrmEntity> = {
      serviceId,
      date: Raw(
        (alias) =>
          `((${alias} + start_time) < :toDateTime AND (${alias} + start_time + (duration * INTERVAL '1 hour')) > :fromDateTime)`,
        { fromDateTime, toDateTime },
      ),
    };

    if (excludeScheduleId !== undefined) {
      where.id = Not(excludeScheduleId);
    }

    const count = await this.scheduleOrmRepository.countBy(where);
    return count > 0;
  }
}
