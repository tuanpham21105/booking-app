import { jest } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { DataSource, Repository } from 'typeorm';
import { PasswordHasher } from '@nestjs/authentication';
import * as path from 'node:path';
import { DataSeederService } from './data-seeder.service';
import { AdminSeederService } from '../../../../modules/users/application/services/admin-seeder.service';
import { UserOrmEntity } from '../../../../modules/users/infrastructure/persistence/entities/user.orm-entity';
import { ProviderOrmEntity } from '../../../../modules/providers/infrastructure/persistence/entities/provider.orm-entity';
import { ServiceOrmEntity } from '../../../../modules/services/infrastructure/persistence/entities/service.orm-entity';
import { ScheduleOrmEntity } from '../../../../modules/schedules/infrastructure/persistence/entities/schedule.orm-entity';
import { BookingOrmEntity } from '../../../../modules/bookings/infrastructure/persistence/entities/booking.orm-entity';

describe('DataSeederService', () => {
  let service: DataSeederService;
  let mockConfigService: jest.Mocked<ConfigService>;
  let mockAdminSeederService: jest.Mocked<AdminSeederService>;
  let mockPasswordHasher: jest.Mocked<PasswordHasher>;
  let mockDataSource: jest.Mocked<DataSource>;

  let mockUserRepo: jest.Mocked<Repository<UserOrmEntity>>;
  let mockProviderRepo: jest.Mocked<Repository<ProviderOrmEntity>>;
  let mockServiceRepo: jest.Mocked<Repository<ServiceOrmEntity>>;
  let mockScheduleRepo: jest.Mocked<Repository<ScheduleOrmEntity>>;
  let mockBookingRepo: jest.Mocked<Repository<BookingOrmEntity>>;

  beforeEach(() => {
    mockConfigService = {
      get: jest.fn(),
    } as unknown as jest.Mocked<ConfigService>;

    mockAdminSeederService = {
      seedAdmin: jest.fn().mockResolvedValue(null),
    } as unknown as jest.Mocked<AdminSeederService>;

    mockPasswordHasher = {
      hash: jest.fn().mockResolvedValue('hashed_password'),
      compare: jest.fn().mockResolvedValue(true),
    } as unknown as jest.Mocked<PasswordHasher>;

    mockUserRepo = {
      count: jest.fn(),
      findOneBy: jest.fn(),
      create: jest.fn((dto) => dto as unknown as UserOrmEntity),
      save: jest.fn(),
    } as unknown as jest.Mocked<Repository<UserOrmEntity>>;

    mockProviderRepo = {
      count: jest.fn(),
      findOneBy: jest.fn(),
      create: jest.fn((dto) => dto as unknown as ProviderOrmEntity),
      save: jest.fn(),
    } as unknown as jest.Mocked<Repository<ProviderOrmEntity>>;

    mockServiceRepo = {
      count: jest.fn(),
      findOneBy: jest.fn(),
      create: jest.fn((dto) => dto as unknown as ServiceOrmEntity),
      save: jest.fn(),
    } as unknown as jest.Mocked<Repository<ServiceOrmEntity>>;

    mockScheduleRepo = {
      count: jest.fn(),
      findOneBy: jest.fn(),
      create: jest.fn((dto) => dto as unknown as ScheduleOrmEntity),
      save: jest.fn(),
    } as unknown as jest.Mocked<Repository<ScheduleOrmEntity>>;

    mockBookingRepo = {
      count: jest.fn(),
      findOneBy: jest.fn(),
      create: jest.fn((dto) => dto as unknown as BookingOrmEntity),
      save: jest.fn(),
    } as unknown as jest.Mocked<Repository<BookingOrmEntity>>;

    mockDataSource = {
      getRepository: jest.fn((target: unknown) => {
        if (target === UserOrmEntity) return mockUserRepo;
        if (target === ProviderOrmEntity) return mockProviderRepo;
        if (target === ServiceOrmEntity) return mockServiceRepo;
        if (target === ScheduleOrmEntity) return mockScheduleRepo;
        if (target === BookingOrmEntity) return mockBookingRepo;
        throw new Error('Unknown entity repository');
      }),
    } as unknown as jest.Mocked<DataSource>;

    service = new DataSeederService(
      mockConfigService,
      mockAdminSeederService,
      mockPasswordHasher,
      mockDataSource,
    );
  });

  describe('onApplicationBootstrap', () => {
    it('should skip seeding when NODE_ENV is not development', async () => {
      mockConfigService.get.mockReturnValue('production');
      const seedAllSpy = jest.spyOn(service, 'seedAll').mockResolvedValue();

      await service.onApplicationBootstrap();

      expect(seedAllSpy).not.toHaveBeenCalled();
    });

    it('should execute seedAll when NODE_ENV is development', async () => {
      mockConfigService.get.mockReturnValue('development');
      const seedAllSpy = jest.spyOn(service, 'seedAll').mockResolvedValue();

      await service.onApplicationBootstrap();

      expect(seedAllSpy).toHaveBeenCalled();
    });
  });

  describe('resolveSeedsDir', () => {
    it('should return a valid path if seeds directory exists', () => {
      const dir = service.resolveSeedsDir();
      expect(dir).toBeDefined();
      expect(typeof dir).toBe('string');
    });
  });

  describe('seedAll', () => {
    it('should always trigger admin seeder first (BR-01)', async () => {
      const seedsDir = service.resolveSeedsDir() ?? path.resolve(process.cwd(), 'seeds');
      jest.spyOn(service, 'resolveSeedsDir').mockReturnValue(seedsDir);
      const seedUsersSpy = jest.spyOn(service, 'seedUsers').mockResolvedValue();
      const seedProvidersSpy = jest.spyOn(service, 'seedProviders').mockResolvedValue();
      const seedServicesSpy = jest.spyOn(service, 'seedServices').mockResolvedValue();
      const seedSchedulesSpy = jest.spyOn(service, 'seedSchedules').mockResolvedValue();
      const seedBookingsSpy = jest.spyOn(service, 'seedBookings').mockResolvedValue();

      await service.seedAll();

      expect(mockAdminSeederService.seedAdmin).toHaveBeenCalled();
      expect(seedUsersSpy).toHaveBeenCalledWith(seedsDir);
      expect(seedProvidersSpy).toHaveBeenCalledWith(seedsDir);
      expect(seedServicesSpy).toHaveBeenCalledWith(seedsDir);
      expect(seedSchedulesSpy).toHaveBeenCalledWith(seedsDir);
      expect(seedBookingsSpy).toHaveBeenCalledWith(seedsDir);
    });

    it('should return early with warning if seeds directory not found', async () => {
      jest.spyOn(service, 'resolveSeedsDir').mockReturnValue(null);
      const seedUsersSpy = jest.spyOn(service, 'seedUsers');

      await service.seedAll();

      expect(mockAdminSeederService.seedAdmin).toHaveBeenCalled();
      expect(seedUsersSpy).not.toHaveBeenCalled();
    });
  });

  describe('seedUsers', () => {
    it('should skip seeding users if table has more than 1 user (admin + others)', async () => {
      mockUserRepo.count.mockResolvedValue(5);

      await service.seedUsers('/fake/dir');

      expect(mockUserRepo.save).not.toHaveBeenCalled();
    });

    it('should seed users when table has only 1 user (admin only)', async () => {
      mockUserRepo.count.mockResolvedValue(1);
      mockUserRepo.findOneBy.mockResolvedValue(null);
      const seedsDir = service.resolveSeedsDir();
      if (!seedsDir) return;

      await service.seedUsers(seedsDir);

      expect(mockPasswordHasher.hash).toHaveBeenCalled();
      expect(mockUserRepo.save).toHaveBeenCalled();
    });
  });

  describe('seedProviders', () => {
    it('should skip seeding providers if table already has records', async () => {
      mockProviderRepo.count.mockResolvedValue(2);

      await service.seedProviders('/fake/dir');

      expect(mockProviderRepo.save).not.toHaveBeenCalled();
    });

    it('should seed providers when table is empty', async () => {
      mockProviderRepo.count.mockResolvedValue(0);
      const seedsDir = service.resolveSeedsDir();
      if (!seedsDir) return;

      await service.seedProviders(seedsDir);

      expect(mockProviderRepo.save).toHaveBeenCalled();
    });
  });

  describe('seedServices', () => {
    it('should skip seeding services if table already has records', async () => {
      mockServiceRepo.count.mockResolvedValue(4);

      await service.seedServices('/fake/dir');

      expect(mockServiceRepo.save).not.toHaveBeenCalled();
    });

    it('should seed services when table is empty and provider exists', async () => {
      mockServiceRepo.count.mockResolvedValue(0);
      mockProviderRepo.findOneBy.mockResolvedValue({ id: 1, name: 'Spa & Wellness Center' } as ProviderOrmEntity);
      const seedsDir = service.resolveSeedsDir();
      if (!seedsDir) return;

      await service.seedServices(seedsDir);

      expect(mockServiceRepo.save).toHaveBeenCalled();
    });
  });

  describe('seedSchedules', () => {
    it('should skip seeding schedules if table already has records', async () => {
      mockScheduleRepo.count.mockResolvedValue(3);

      await service.seedSchedules('/fake/dir');

      expect(mockScheduleRepo.save).not.toHaveBeenCalled();
    });

    it('should seed schedules when table is empty and service exists', async () => {
      mockScheduleRepo.count.mockResolvedValue(0);
      mockServiceRepo.findOneBy.mockResolvedValue({ id: 1, name: 'Massage trị liệu đá nóng toàn thân' } as ServiceOrmEntity);
      const seedsDir = service.resolveSeedsDir();
      if (!seedsDir) return;

      await service.seedSchedules(seedsDir);

      expect(mockScheduleRepo.save).toHaveBeenCalled();
    });
  });

  describe('seedBookings', () => {
    it('should skip seeding bookings if table already has records', async () => {
      mockBookingRepo.count.mockResolvedValue(5);

      await service.seedBookings('/fake/dir');

      expect(mockBookingRepo.save).not.toHaveBeenCalled();
    });

    it('should seed bookings when table is empty and relations exist', async () => {
      mockBookingRepo.count.mockResolvedValue(0);
      mockConfigService.get.mockReturnValue(0.15);
      mockUserRepo.findOneBy.mockResolvedValue({ id: 2, email: 'customer1@gmail.com' } as UserOrmEntity);
      mockServiceRepo.findOneBy.mockResolvedValue({
        id: 1,
        providerId: 1,
        name: 'Massage trị liệu đá nóng toàn thân',
      } as ServiceOrmEntity);
      mockProviderRepo.findOneBy.mockResolvedValue({
        id: 1,
        name: 'Spa & Wellness Center',
      } as ProviderOrmEntity);
      mockScheduleRepo.findOneBy.mockResolvedValue({ id: 10, serviceId: 1, date: '2026-12-05', startTime: '09:00:00' } as ScheduleOrmEntity);
      const seedsDir = service.resolveSeedsDir();
      if (!seedsDir) return;

      await service.seedBookings(seedsDir);

      expect(mockBookingRepo.save).toHaveBeenCalled();
      const savedBookings = mockBookingRepo.save.mock.calls[0][0] as unknown as BookingOrmEntity[];
      expect(savedBookings.some((b) => b.cancellationFeeRatio === 0.15)).toBe(true);
      expect(savedBookings.every((b) => b.providerNameSnapshot === 'Spa & Wellness Center')).toBe(true);
    });
  });
});
