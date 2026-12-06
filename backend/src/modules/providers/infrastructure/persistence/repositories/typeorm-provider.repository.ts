import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, ILike, Repository } from 'typeorm';
import { ProviderRepository } from '../../../domain/repositories/provider.repository.port';
import { Provider } from '../../../domain/entities/provider.entity';
import { Service } from '../../../../services/domain/entities/service.entity';
import { ProviderOrmEntity } from '../entities/provider.orm-entity';
import {
  calculatePagination,
  convertToDomain,
  convertToDomainList,
} from '../../../../../common/utils';
import { ProviderLatestServiceRow } from '../dto/provider-details-with-service-row.dto';

@Injectable()
export class TypeOrmProviderRepository extends ProviderRepository {
  private static readonly LATEST_SERVICES_LIMIT = 5;

  constructor(
    @InjectRepository(ProviderOrmEntity)
    private readonly providerOrmRepository: Repository<ProviderOrmEntity>,
  ) {
    super();
  }

  /**
   * Lấy thông tin Provider theo ID kèm tối đa 5 Service mới nhất
   * thông qua PostgreSQL LEFT JOIN LATERAL (sắp xếp theo thời gian và ID giảm dần).
   */
  async findById(id: number): Promise<Provider | null> {
    const sql = `
      SELECT
        p.id AS provider_id,
        p.name AS provider_name,
        p.description AS provider_description,
        p.created_at AS provider_created_at,
        p.updated_at AS provider_updated_at,
        s.id AS service_id,
        s.provider_id AS service_provider_id,
        s.name AS service_name,
        s.description AS service_description,
        s.price AS service_price,
        s.created_at AS service_created_at,
        s.updated_at AS service_updated_at
      FROM providers p
      LEFT JOIN LATERAL (
        SELECT
          srv.id,
          srv.provider_id,
          srv.name,
          srv.description,
          srv.price,
          srv.created_at,
          srv.updated_at
        FROM services srv
        WHERE srv.provider_id = p.id
        ORDER BY srv.created_at DESC, srv.id DESC
        LIMIT $2
      ) s ON true
      WHERE p.id = $1
      ORDER BY s.created_at DESC NULLS LAST, s.id DESC NULLS LAST
    `;

    const rows = (await this.providerOrmRepository.query(sql, [
      id,
      TypeOrmProviderRepository.LATEST_SERVICES_LIMIT,
    ])) as ProviderLatestServiceRow[];

    if (rows.length === 0) {
      return null;
    }

    return this.mapLatestServiceRowsToProvider(rows);
  }

  private mapLatestServiceRowsToProvider(rows: ProviderLatestServiceRow[]): Provider {
    const firstRow = rows[0];
    const services: Service[] = [];

    for (const row of rows) {
      if (row.service_id === null) {
        continue;
      }

      services.push(
        new Service(
          row.service_provider_id ?? firstRow.provider_id,
          row.service_name ?? '',
          Number(row.service_price ?? 0),
          row.service_description,
          row.service_id,
          row.service_created_at ? this.toDate(row.service_created_at) : undefined,
          row.service_updated_at ? this.toDate(row.service_updated_at) : undefined,
        ),
      );
    }

    return new Provider(
      firstRow.provider_name,
      firstRow.provider_description,
      firstRow.provider_id,
      this.toDate(firstRow.provider_created_at),
      this.toDate(firstRow.provider_updated_at),
      services,
    );
  }

  private toDate(value: Date | string): Date {
    return value instanceof Date ? value : new Date(value);
  }

  async findByName(name: string): Promise<Provider | null> {
    const entity = await this.providerOrmRepository.findOne({ where: { name } });
    return convertToDomain(Provider, entity);
  }

  async findAll(
    page: number = 1,
    limit: number = 10,
    search?: string,
  ): Promise<[Provider[], number]> {
    const { skip, take } = calculatePagination(page, limit);

    let where: FindOptionsWhere<ProviderOrmEntity> | undefined;

    if (search?.trim()) {
      where = { name: ILike(`%${search.trim()}%`) };
    }

    const [entities, total] = await this.providerOrmRepository.findAndCount({
      skip,
      take,
      ...(where !== undefined ? { where } : {}),
      order: { createdAt: 'DESC' },
    });

    return [convertToDomainList(Provider, entities), total];
  }

  async create(name: string, description?: string | null): Promise<Provider> {
    const entity = this.providerOrmRepository.create({
      name,
      description: description ?? null,
    });
    const saved = await this.providerOrmRepository.save(entity);
    return convertToDomain(Provider, saved) as Provider;
  }

  async update(
    id: number,
    name?: string,
    description?: string | null,
  ): Promise<Provider | null> {
    const existing = await this.providerOrmRepository.findOne({ where: { id } });
    if (!existing) {
      return null;
    }

    if (name !== undefined) existing.name = name;
    if (description !== undefined) existing.description = description;

    const updated = await this.providerOrmRepository.save(existing);
    return convertToDomain(Provider, updated);
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.providerOrmRepository.delete(id);
    return (result.affected ?? 0) > 0;
  }
}
