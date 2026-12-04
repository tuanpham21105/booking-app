import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  FindOptionsWhere,
  In,
  LessThanOrEqual,
  Not,
  Raw,
  Repository,
} from 'typeorm';
import { ScheduleRepository } from '../../../domain/repositories/schedule.repository.port';
import { Schedule } from '../../../domain/entities/schedule.entity';
import { Service } from '../../../../services/domain/entities/service.entity';
import { Booking } from '../../../../bookings/domain/entities/booking.entity';
import { User } from '../../../../users/domain/entities/user.entity';
import { ScheduleOrmEntity } from '../entities/schedule.orm-entity';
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

  async findById(id: number): Promise<Schedule | null> {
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

    return this.toDomain(entity);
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
   * trong 1 lệnh query duy nhất (không phân trang), phục vụ biểu đồ Gantt.
   */
  async findTimeline(
    serviceIds: number[],
    fromDate: string,
    toDate: string,
  ): Promise<Schedule[]> {
    if (serviceIds.length === 0) {
      return [];
    }

    const entities = await this.scheduleOrmRepository.find({
      where: {
        serviceId: In(serviceIds),
        date: this.buildDateRangeFilter(fromDate, toDate),
      },
      relations: {
        service: true,
        bookings: {
          customer: true,
        },
      },
      order: { date: 'ASC', startTime: 'ASC' },
    });

    return entities.map((entity) => this.toDomain(entity));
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
  ): Promise<Schedule> {
    const entity = this.scheduleOrmRepository.create({
      serviceId,
      date,
      startTime,
      duration,
      totalSlots,
    });

    const saved = await this.scheduleOrmRepository.save(entity);
    return convertToDomain(Schedule, saved);
  }

  async update(
    id: number,
    startTime?: string,
    duration?: number,
    totalSlots?: number,
  ): Promise<Schedule | null> {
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
    return this.toDomain(saved);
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
