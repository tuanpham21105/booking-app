import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, ILike, Repository } from 'typeorm';
import { ServiceRepository } from '../../../domain/repositories/service.repository.port';
import {
  ScheduleWithBookedSlots,
  ServiceDetailDto,
} from '../../../domain/dto';
import { Service } from '../../../domain/entities/service.entity';
import { Provider } from '../../../../providers/domain/entities/provider.entity';
import { ServiceOrmEntity } from '../entities/service.orm-entity';
import { ServiceDetailWithSchedulesRow } from '../dto';
import {
  calculatePagination,
  convertToDomain,
} from '../../../../../common/utils';

@Injectable()
export class TypeOrmServiceRepository extends ServiceRepository {
  constructor(
    @InjectRepository(ServiceOrmEntity)
    private readonly serviceOrmRepository: Repository<ServiceOrmEntity>,
  ) {
    super();
  }

  /**
   * Lấy thông tin Service theo ID kèm tối đa 5 Schedule sắp diễn ra và tổng số chỗ đã đặt (booked_slots).
   */
  async findById(id: number): Promise<ServiceDetailDto | null> {
    const sql = `
      SELECT
        srv.*,
        p.name AS provider_name,
        p.description AS provider_description,
        s.id AS schedule_id,
        s.date AS schedule_date,
        s.start_time AS schedule_start_time,
        s.duration AS schedule_duration,
        s.total_slots AS schedule_total_slots,
        s.created_at AS schedule_created_at,
        s.updated_at AS schedule_updated_at,
        s.booked_slots AS schedule_booked_slots
      FROM services srv
      LEFT JOIN providers p ON p.id = srv.provider_id
      LEFT JOIN LATERAL (
        SELECT
          s.*,
          COALESCE(SUM(b.quantity), 0) AS booked_slots
        FROM schedules s
        LEFT JOIN bookings b
          ON b.schedule_id = s.id
          AND b.status IN ('CONFIRMED', 'PENDING')
        WHERE s.service_id = srv.id
          AND s.date > NOW()
        GROUP BY s.id
        ORDER BY s.date ASC
        LIMIT 5
      ) s ON true
      WHERE srv.id = $1
      ORDER BY s.date ASC NULLS LAST
    `;

    const rows = (await this.serviceOrmRepository.query(sql, [
      id,
    ])) as ServiceDetailWithSchedulesRow[];

    if (rows.length === 0) {
      return null;
    }

    return this.mapRowsToServiceDetail(rows);
  }

  private mapRowsToServiceDetail(
    rows: ServiceDetailWithSchedulesRow[],
  ): ServiceDetailDto {
    const firstRow = rows[0];
    const schedules: ScheduleWithBookedSlots[] = [];

    for (const row of rows) {
      if (row.schedule_id === null) {
        continue;
      }

      schedules.push(
        new ScheduleWithBookedSlots(
          firstRow.id,
          this.toDateOnlyString(row.schedule_date),
          row.schedule_start_time ?? '',
          Number(row.schedule_duration ?? 0),
          Number(row.schedule_total_slots ?? 0),
          Number(row.schedule_booked_slots ?? 0),
          row.schedule_id,
          row.schedule_created_at ? this.toDate(row.schedule_created_at) : undefined,
          row.schedule_updated_at ? this.toDate(row.schedule_updated_at) : undefined,
        ),
      );
    }

    const provider = firstRow.provider_name
      ? new Provider(
          firstRow.provider_name,
          firstRow.provider_description ?? null,
          firstRow.provider_id,
        )
      : undefined;

    return new ServiceDetailDto(
      firstRow.provider_id,
      firstRow.name,
      Number(firstRow.price),
      firstRow.description,
      firstRow.id,
      this.toDate(firstRow.created_at),
      this.toDate(firstRow.updated_at),
      provider,
      schedules,
    );
  }

  private toDate(value: Date | string): Date {
    return value instanceof Date ? value : new Date(value);
  }

  private toDateOnlyString(value: Date | string | null): string {
    if (!value) {
      return '';
    }
    if (value instanceof Date) {
      const year = value.getFullYear();
      const month = String(value.getMonth() + 1).padStart(2, '0');
      const day = String(value.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
    return value;
  }

  async findAll(
    page: number = 1,
    limit: number = 10,
    search?: string,
    providerId?: number,
  ): Promise<[Service[], number]> {
    const { skip, take } = calculatePagination(page, limit);

    const where: FindOptionsWhere<ServiceOrmEntity> = {};

    if (providerId !== undefined) {
      where.providerId = providerId;
    }

    if (search?.trim()) {
      where.name = ILike(`%${search.trim()}%`);
    }

    const [entities, total] = await this.serviceOrmRepository.findAndCount({
      skip,
      take,
      ...(Object.keys(where).length > 0 ? { where } : {}),
      relations: { provider: true },
      order: { createdAt: 'DESC' },
    });

    const services = entities.map((entity) => {
      const service = convertToDomain(Service, entity);
      if (entity.provider) {
        service.provider = convertToDomain(Provider, entity.provider);
      }
      return service;
    });

    return [services, total];
  }

  async create(
    providerId: number,
    name: string,
    price: number,
    description?: string | null,
  ): Promise<ServiceDetailDto> {
    const entity = this.serviceOrmRepository.create({
      providerId,
      name,
      price,
      description: description ?? null,
    });

    const saved = await this.serviceOrmRepository.save(entity);
    return this.mapOrmEntityToServiceDetail(saved);
  }

  async update(
    id: number,
    providerId?: number,
    name?: string,
    price?: number,
    description?: string | null,
  ): Promise<ServiceDetailDto | null> {
    const existing = await this.serviceOrmRepository.findOne({ where: { id } });
    if (!existing) {
      return null;
    }

    if (providerId !== undefined) existing.providerId = providerId;
    if (name !== undefined) existing.name = name;
    if (price !== undefined) existing.price = price;
    if (description !== undefined) existing.description = description;

    const updated = await this.serviceOrmRepository.save(existing);
    return this.mapOrmEntityToServiceDetail(updated);
  }

  private mapOrmEntityToServiceDetail(entity: ServiceOrmEntity): ServiceDetailDto {
    return new ServiceDetailDto(
      entity.providerId,
      entity.name,
      Number(entity.price),
      entity.description,
      entity.id,
      entity.createdAt,
      entity.updatedAt,
      undefined,
      [],
    );
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.serviceOrmRepository.delete(id);
    return (result.affected ?? 0) > 0;
  }
}
