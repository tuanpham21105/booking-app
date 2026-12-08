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
