import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { TypeOrmServiceRepository } from './typeorm-service.repository';
import { ServiceOrmEntity } from '../entities/service.orm-entity';
import {
  ScheduleWithBookedSlots,
  ServiceDetailDto,
} from '../../../domain/dto';

class MockServiceOrmRepository {
  findOneResult: ServiceOrmEntity | null = null;
  findAndCountResult: [ServiceOrmEntity[], number] = [[], 0];
  queryResult: unknown[] = [];
  lastQuerySql?: string;
  lastQueryParams?: unknown[];
  createdEntity?: Partial<ServiceOrmEntity>;
  savedEntity?: ServiceOrmEntity;
  deletedId?: number;

  async query(sql: string, parameters?: unknown[]): Promise<unknown[]> {
    this.lastQuerySql = sql;
    this.lastQueryParams = parameters;
    return this.queryResult;
  }

  async findOne(): Promise<ServiceOrmEntity | null> {
    return this.findOneResult;
  }

  async findAndCount(): Promise<[ServiceOrmEntity[], number]> {
    return this.findAndCountResult;
  }

  create(entity: Partial<ServiceOrmEntity>): ServiceOrmEntity {
    this.createdEntity = entity;
    const orm = new ServiceOrmEntity();
    orm.id = 1;
    orm.providerId = entity.providerId!;
    orm.name = entity.name!;
    orm.price = entity.price!;
    orm.description = entity.description ?? null;
    orm.createdAt = new Date('2026-11-26T00:00:00.000Z');
    orm.updatedAt = new Date('2026-11-26T00:00:00.000Z');
    return orm;
  }

  async save(entity: ServiceOrmEntity): Promise<ServiceOrmEntity> {
    this.savedEntity = entity;
    return entity;
  }

  async delete(id: number): Promise<{ affected?: number }> {
    this.deletedId = id;
    return { affected: id === 999 ? 0 : 1 };
  }
}

describe('TypeOrmServiceRepository', () => {
  let repository: TypeOrmServiceRepository;
  let mockOrm: MockServiceOrmRepository;

  beforeEach(async () => {
    mockOrm = new MockServiceOrmRepository();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TypeOrmServiceRepository,
        {
          provide: getRepositoryToken(ServiceOrmEntity),
          useValue: mockOrm,
        },
      ],
    }).compile();

    repository = module.get<TypeOrmServiceRepository>(TypeOrmServiceRepository);
  });

  it('should be defined', () => {
    expect(repository).toBeDefined();
  });

  describe('findById', () => {
    it('should return null when not found', async () => {
      mockOrm.queryResult = [];
      const result = await repository.findById(1);
      expect(mockOrm.lastQueryParams).toEqual([1]);
      expect(result).toBeNull();
    });

    it('should return ServiceDetailDto with upcoming schedules and bookedSlots when found', async () => {
      mockOrm.queryResult = [
        {
          id: 1,
          provider_id: 10,
          provider_name: 'Trung Tâm Thể Thao Pegasus',
          provider_description: 'Mô tả nhà cung cấp',
          name: 'Sân Cầu Lông VIP',
          description: 'Mô tả',
          price: '150000.00',
          created_at: new Date('2026-12-01T00:00:00.000Z'),
          updated_at: new Date('2026-12-01T00:00:00.000Z'),
          schedule_id: 5,
          schedule_date: '2026-12-10',
          schedule_start_time: '08:00:00',
          schedule_duration: 2,
          schedule_total_slots: 6,
          schedule_created_at: new Date('2026-12-01T01:00:00.000Z'),
          schedule_updated_at: new Date('2026-12-01T01:00:00.000Z'),
          schedule_booked_slots: '3',
        },
      ];

      const result = await repository.findById(1);

      expect(mockOrm.lastQuerySql).toContain('LEFT JOIN providers p ON p.id = srv.provider_id');
      expect(mockOrm.lastQuerySql).toContain('LEFT JOIN LATERAL');
      expect(mockOrm.lastQuerySql).toContain('COALESCE(SUM(b.quantity), 0) AS booked_slots');
      expect(mockOrm.lastQuerySql).toContain('LIMIT 5');
      expect(mockOrm.lastQueryParams).toEqual([1]);
      expect(result).toBeInstanceOf(ServiceDetailDto);
      expect(result?.id).toBe(1);
      expect(result?.providerId).toBe(10);
      expect(result?.provider).toMatchObject({
        id: 10,
        name: 'Trung Tâm Thể Thao Pegasus',
        description: 'Mô tả nhà cung cấp',
      });
      expect(result?.name).toBe('Sân Cầu Lông VIP');
      expect(result?.price).toBe(150000);
      expect(result?.schedules).toHaveLength(1);
      expect(result?.schedules?.[0]).toBeInstanceOf(ScheduleWithBookedSlots);
      expect(result?.schedules?.[0]).toMatchObject({
        id: 5,
        serviceId: 1,
        date: '2026-12-10',
        startTime: '08:00:00',
        duration: 2,
        totalSlots: 6,
        bookedSlots: 3,
      });
    });

    it('should return ServiceDetailDto with empty schedules when service has no upcoming schedules', async () => {
      mockOrm.queryResult = [
        {
          id: 1,
          provider_id: 10,
          name: 'Sân Cầu Lông VIP',
          description: null,
          price: 150000,
          created_at: '2026-12-01T00:00:00.000Z',
          updated_at: '2026-12-01T00:00:00.000Z',
          schedule_id: null,
          schedule_date: null,
          schedule_start_time: null,
          schedule_duration: null,
          schedule_total_slots: null,
          schedule_created_at: null,
          schedule_updated_at: null,
          schedule_booked_slots: null,
        },
      ];

      const result = await repository.findById(1);

      expect(result).toBeInstanceOf(ServiceDetailDto);
      expect(result?.provider).toBeUndefined();
      expect(result?.schedules).toEqual([]);
    });

    it('should format schedule_date when returned as Date instance', async () => {
      mockOrm.queryResult = [
        {
          id: 1,
          provider_id: 10,
          name: 'Sân Cầu Lông VIP',
          description: null,
          price: 150000,
          created_at: new Date('2026-12-01T00:00:00.000Z'),
          updated_at: new Date('2026-12-01T00:00:00.000Z'),
          schedule_id: 7,
          schedule_date: new Date(2026, 11, 15),
          schedule_start_time: '09:30:00',
          schedule_duration: 1,
          schedule_total_slots: 4,
          schedule_created_at: null,
          schedule_updated_at: null,
          schedule_booked_slots: 0,
        },
      ];

      const result = await repository.findById(1);

      expect(result?.schedules?.[0]?.date).toBe('2026-12-15');
      expect(result?.schedules?.[0]?.bookedSlots).toBe(0);
    });
  });

  describe('findAll', () => {
    it('should return list of services and total count', async () => {
      const orm = new ServiceOrmEntity();
      orm.id = 1;
      orm.providerId = 1;
      orm.name = 'Sân 1';
      orm.price = 100000;

      mockOrm.findAndCountResult = [[orm], 1];

      const [services, total] = await repository.findAll(1, 10, 'Sân', 1);
      expect(total).toBe(1);
      expect(services.length).toBe(1);
      expect(services[0].id).toBe(1);
    });
  });

  describe('create', () => {
    it('should create and return ServiceDetailDto', async () => {
      const result = await repository.create(1, 'Sân VIP', 150000, 'Mô tả');
      expect(result).toBeInstanceOf(ServiceDetailDto);
      expect(result.name).toBe('Sân VIP');
      expect(result.price).toBe(150000);
      expect(result.providerId).toBe(1);
      expect(result.schedules).toEqual([]);
    });
  });

  describe('update', () => {
    it('should return null if service not found', async () => {
      mockOrm.findOneResult = null;
      const result = await repository.update(999, 1, 'New Name');
      expect(result).toBeNull();
    });

    it('should update and return updated ServiceDetailDto', async () => {
      const existing = new ServiceOrmEntity();
      existing.id = 1;
      existing.providerId = 1;
      existing.name = 'Old Name';
      existing.price = 100000;
      mockOrm.findOneResult = existing;

      const result = await repository.update(1, 2, 'New Name', 200000, 'New Desc');
      expect(result).toBeInstanceOf(ServiceDetailDto);
      expect(result?.name).toBe('New Name');
      expect(result?.price).toBe(200000);
      expect(result?.providerId).toBe(2);
      expect(result?.description).toBe('New Desc');
      expect(result?.schedules).toEqual([]);
    });
  });

  describe('delete', () => {
    it('should return true when affected > 0', async () => {
      const result = await repository.delete(1);
      expect(result).toBe(true);
    });

    it('should return false when affected = 0', async () => {
      const result = await repository.delete(999);
      expect(result).toBe(false);
    });
  });
});
