import { jest } from '@jest/globals';
import { getMetadataArgsStorage } from 'typeorm';
import { UserOrmEntity } from '../../../modules/users/infrastructure/persistence/entities/user.orm-entity';
import { ProviderOrmEntity } from '../../../modules/providers/infrastructure/persistence/entities/provider.orm-entity';
import { ServiceOrmEntity } from '../../../modules/services/infrastructure/persistence/entities/service.orm-entity';
import { ScheduleOrmEntity } from '../../../modules/schedules/infrastructure/persistence/entities/schedule.orm-entity';
import { BookingOrmEntity } from '../../../modules/bookings/infrastructure/persistence/entities/booking.orm-entity';
import { UsersService } from '../../../modules/users/application/services/users.service';
import { ProvidersService } from '../../../modules/providers/application/services/providers.service';
import { ServicesService } from '../../../modules/services/application/services/services.service';
import { SchedulesService } from '../../../modules/schedules/application/services/schedules.service';
import { BookingsService } from '../../../modules/bookings/application/services/bookings.service';
import { UserRepositoryPort } from '../../../modules/users/domain/repositories/user.repository.port';
import { ProviderRepositoryPort } from '../../../modules/providers/domain/repositories/provider.repository.port';
import { ServiceRepositoryPort } from '../../../modules/services/domain/repositories/service.repository.port';
import { ScheduleRepositoryPort } from '../../../modules/schedules/domain/repositories/schedule.repository.port';
import { UserRole } from '../../../modules/users/domain/enums/user-role.enum';
import { User } from '../../../modules/users/domain/entities/user.entity';
import { Provider } from '../../../modules/providers/domain/entities/provider.entity';
import { Service } from '../../../modules/services/domain/entities/service.entity';
import { Schedule } from '../../../modules/schedules/domain/entities/schedule.entity';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('Cascade Deletion Specification (BR-04)', () => {
  describe('TypeORM ORM Entities Metadata & Foreign Key Cascade Options', () => {
    const storage = getMetadataArgsStorage();

    it('should configure BookingOrmEntity.customer with onDelete: SET NULL', () => {
      const relation = storage.relations.find(
        (r) => r.target === BookingOrmEntity && r.propertyName === 'customer',
      );
      expect(relation).toBeDefined();
      expect(relation?.relationType).toBe('many-to-one');
      expect(relation?.options.onDelete).toBe('SET NULL');
      expect(relation?.options.onUpdate).toBe('CASCADE');
    });

    it('should configure BookingOrmEntity.schedule with onDelete: SET NULL', () => {
      const relation = storage.relations.find(
        (r) => r.target === BookingOrmEntity && r.propertyName === 'schedule',
      );
      expect(relation).toBeDefined();
      expect(relation?.relationType).toBe('many-to-one');
      expect(relation?.options.onDelete).toBe('SET NULL');
      expect(relation?.options.onUpdate).toBe('CASCADE');
    });

    it('should configure BookingOrmEntity.processedBy with onDelete: SET NULL', () => {
      const relation = storage.relations.find(
        (r) => r.target === BookingOrmEntity && r.propertyName === 'processedBy',
      );
      expect(relation).toBeDefined();
      expect(relation?.relationType).toBe('many-to-one');
      expect(relation?.options.onDelete).toBe('SET NULL');
      expect(relation?.options.onUpdate).toBe('CASCADE');
    });

    it('should configure ScheduleOrmEntity.service with onDelete: CASCADE', () => {
      const relation = storage.relations.find(
        (r) => r.target === ScheduleOrmEntity && r.propertyName === 'service',
      );
      expect(relation).toBeDefined();
      expect(relation?.relationType).toBe('many-to-one');
      expect(relation?.options.onDelete).toBe('CASCADE');
      expect(relation?.options.onUpdate).toBe('CASCADE');
    });

    it('should configure ServiceOrmEntity.provider with onDelete: CASCADE', () => {
      const relation = storage.relations.find(
        (r) => r.target === ServiceOrmEntity && r.propertyName === 'provider',
      );
      expect(relation).toBeDefined();
      expect(relation?.relationType).toBe('many-to-one');
      expect(relation?.options.onDelete).toBe('CASCADE');
      expect(relation?.options.onUpdate).toBe('CASCADE');
    });

    it('should have correct inverse OneToMany relations across entities', () => {
      const userBookings = storage.relations.find(
        (r) => r.target === UserOrmEntity && r.propertyName === 'bookings',
      );
      expect(userBookings).toBeDefined();
      expect(userBookings?.relationType).toBe('one-to-many');

      const providerServices = storage.relations.find(
        (r) => r.target === ProviderOrmEntity && r.propertyName === 'services',
      );
      expect(providerServices).toBeDefined();
      expect(providerServices?.relationType).toBe('one-to-many');

      const serviceSchedules = storage.relations.find(
        (r) => r.target === ServiceOrmEntity && r.propertyName === 'schedules',
      );
      expect(serviceSchedules).toBeDefined();
      expect(serviceSchedules?.relationType).toBe('one-to-many');

      const scheduleBookings = storage.relations.find(
        (r) => r.target === ScheduleOrmEntity && r.propertyName === 'bookings',
      );
      expect(scheduleBookings).toBeDefined();
      expect(scheduleBookings?.relationType).toBe('one-to-many');
    });
  });

  describe('Service Layer Deletion Logic & Invariant Guardrails', () => {
    describe('UsersService deletion guardrails (BR-01 & BR-04)', () => {
      let usersService: UsersService;
      let mockUserRepo: jest.Mocked<UserRepositoryPort>;
      let mockBookingsService: Pick<BookingsService, 'updateOnForeignKeySetNull'>;

      beforeEach(() => {
        mockUserRepo = {
          findById: jest.fn(),
          findByEmail: jest.fn(),
          findAll: jest.fn(),
          save: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
          delete: jest.fn(),
        } as unknown as jest.Mocked<UserRepositoryPort>;

        mockBookingsService = {
          updateOnForeignKeySetNull: jest.fn<BookingsService['updateOnForeignKeySetNull']>().mockResolvedValue(undefined),
        };

        usersService = new UsersService(
          mockUserRepo,
          { hash: jest.fn(), compare: jest.fn() },
          mockBookingsService as unknown as BookingsService,
        );
      });

      it('should prevent deletion of Admin user (BR-01)', async () => {
        const adminUser = new User(
          'System Admin',
          'admin@bookingapp.com',
          'hash',
          UserRole.ADMIN,
          1,
        );
        mockUserRepo.findById.mockResolvedValue(adminUser);

        await expect(usersService.delete(1)).rejects.toThrow(BadRequestException);
        expect(mockBookingsService.updateOnForeignKeySetNull).not.toHaveBeenCalled();
        expect(mockUserRepo.delete).not.toHaveBeenCalled();
      });

      it('should update bookings snapshot/status and allow deletion of Customer user', async () => {
        const customerUser = new User(
          'Customer John',
          'customer@example.com',
          'hash',
          UserRole.CUSTOMER,
          2,
        );
        mockUserRepo.findById.mockResolvedValue(customerUser);
        mockUserRepo.delete.mockResolvedValue(true);

        const result = await usersService.delete(2, 1);
        expect(result).toBe(true);
        expect(mockBookingsService.updateOnForeignKeySetNull).toHaveBeenCalledWith(1, { customerId: 2 });
        expect(mockUserRepo.delete).toHaveBeenCalledWith(2);
      });

      it('should throw NotFoundException if user to delete does not exist', async () => {
        mockUserRepo.findById.mockResolvedValue(null);

        await expect(usersService.delete(999)).rejects.toThrow(NotFoundException);
        expect(mockBookingsService.updateOnForeignKeySetNull).not.toHaveBeenCalled();
      });
    });

    describe('ProvidersService deletion guardrails (BR-04)', () => {
      let providersService: ProvidersService;
      let mockProviderRepo: jest.Mocked<ProviderRepositoryPort>;
      let mockBookingsService: Pick<BookingsService, 'updateOnForeignKeySetNull'>;

      beforeEach(() => {
        mockProviderRepo = {
          findById: jest.fn(),
          findByName: jest.fn(),
          findAll: jest.fn(),
          save: jest.fn(),
          delete: jest.fn(),
        } as unknown as jest.Mocked<ProviderRepositoryPort>;

        mockBookingsService = {
          updateOnForeignKeySetNull: jest.fn<BookingsService['updateOnForeignKeySetNull']>().mockResolvedValue(undefined),
        };

        providersService = new ProvidersService(
          mockProviderRepo,
          mockBookingsService as unknown as BookingsService,
        );
      });

      it('should update bookings and delete provider to trigger cascade delete in DB', async () => {
        const provider = new Provider('Provider A', 'Desc', 1);
        mockProviderRepo.findById.mockResolvedValue(provider);
        mockProviderRepo.delete.mockResolvedValue(true);

        await providersService.delete(1, 99);
        expect(mockBookingsService.updateOnForeignKeySetNull).toHaveBeenCalledWith(99, { providerId: 1 });
        expect(mockProviderRepo.delete).toHaveBeenCalledWith(1);
      });

      it('should throw NotFoundException when deleting non-existent provider', async () => {
        mockProviderRepo.findById.mockResolvedValue(null);

        await expect(providersService.delete(999)).rejects.toThrow(NotFoundException);
        expect(mockBookingsService.updateOnForeignKeySetNull).not.toHaveBeenCalled();
      });
    });

    describe('ServicesService deletion guardrails (BR-04)', () => {
      let servicesService: ServicesService;
      let mockServiceRepo: jest.Mocked<ServiceRepositoryPort>;
      let mockProviderRepo: jest.Mocked<ProviderRepositoryPort>;
      let mockBookingsService: Pick<BookingsService, 'updateOnForeignKeySetNull'>;

      beforeEach(() => {
        mockServiceRepo = {
          findById: jest.fn(),
          findAll: jest.fn(),
          save: jest.fn(),
          delete: jest.fn(),
        } as unknown as jest.Mocked<ServiceRepositoryPort>;

        mockProviderRepo = {
          findById: jest.fn(),
          findByName: jest.fn(),
          findAll: jest.fn(),
          save: jest.fn(),
          delete: jest.fn(),
        } as unknown as jest.Mocked<ProviderRepositoryPort>;

        mockBookingsService = {
          updateOnForeignKeySetNull: jest.fn<BookingsService['updateOnForeignKeySetNull']>().mockResolvedValue(undefined),
        };

        servicesService = new ServicesService(
          mockServiceRepo,
          mockProviderRepo,
          mockBookingsService as unknown as BookingsService,
        );
      });

      it('should update bookings and delete service to cascade to schedules in DB', async () => {
        const service = new Service(1, 'Service X', 100, 'Desc', 10);
        mockServiceRepo.findById.mockResolvedValue(service);
        mockServiceRepo.delete.mockResolvedValue(true);

        await servicesService.delete(10, 99);
        expect(mockBookingsService.updateOnForeignKeySetNull).toHaveBeenCalledWith(99, { serviceId: 10 });
        expect(mockServiceRepo.delete).toHaveBeenCalledWith(10);
      });

      it('should throw NotFoundException when deleting non-existent service', async () => {
        mockServiceRepo.findById.mockResolvedValue(null);

        await expect(servicesService.delete(999)).rejects.toThrow(NotFoundException);
        expect(mockBookingsService.updateOnForeignKeySetNull).not.toHaveBeenCalled();
      });
    });

    describe('SchedulesService deletion guardrails (BR-04)', () => {
      let schedulesService: SchedulesService;
      let mockScheduleRepo: jest.Mocked<ScheduleRepositoryPort>;
      let mockServiceRepo: jest.Mocked<ServiceRepositoryPort>;
      let mockBookingsService: Pick<BookingsService, 'updateOnForeignKeySetNull'>;

      beforeEach(() => {
        mockScheduleRepo = {
          findById: jest.fn(),
          findAll: jest.fn(),
          save: jest.fn(),
          delete: jest.fn(),
          findByServiceAndDate: jest.fn(),
          countBookedSlotsByScheduleId: jest.fn(),
        } as unknown as jest.Mocked<ScheduleRepositoryPort>;

        mockServiceRepo = {
          findById: jest.fn(),
          findAll: jest.fn(),
          save: jest.fn(),
          delete: jest.fn(),
        } as unknown as jest.Mocked<ServiceRepositoryPort>;

        mockBookingsService = {
          updateOnForeignKeySetNull: jest.fn<BookingsService['updateOnForeignKeySetNull']>().mockResolvedValue(undefined),
        };

        schedulesService = new SchedulesService(
          mockScheduleRepo,
          mockServiceRepo,
          mockBookingsService as unknown as BookingsService,
        );
      });

      it('should update bookings and delete schedule to set null FK in DB', async () => {
        const schedule = new Schedule(10, '2026-12-01', '09:00:00', 2, 10, 20);
        mockScheduleRepo.findById.mockResolvedValue(schedule);
        mockScheduleRepo.delete.mockResolvedValue(true);

        await schedulesService.delete(20, 99);
        expect(mockBookingsService.updateOnForeignKeySetNull).toHaveBeenCalledWith(99, { scheduleId: 20 });
        expect(mockScheduleRepo.delete).toHaveBeenCalledWith(20);
      });

      it('should throw NotFoundException when deleting non-existent schedule', async () => {
        mockScheduleRepo.findById.mockResolvedValue(null);

        await expect(schedulesService.delete(999)).rejects.toThrow(NotFoundException);
        expect(mockBookingsService.updateOnForeignKeySetNull).not.toHaveBeenCalled();
      });
    });
  });
});
