import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { getDataSourceToken } from '@nestjs/typeorm';
import {
  AuthenticationStorage,
  InMemoryRefreshTokenStore,
} from '@nestjs/authentication';
import { AppModule } from '../src/app.module';
import { TypeOrmRefreshTokenStore } from '../src/modules/auth/infrastructure/persistence/typeorm-refresh-token.store';
import { HttpExceptionFilter } from '../src/common/presentation/filters';
import { UserRepository } from '../src/modules/users/domain/repositories/user.repository.port';
import { ProviderRepository } from '../src/modules/providers/domain/repositories/provider.repository.port';
import { ServiceRepository } from '../src/modules/services/domain/repositories/service.repository.port';
import { ScheduleRepository } from '../src/modules/schedules/domain/repositories/schedule.repository.port';
import { BookingRepository } from '../src/modules/bookings/domain/repositories/booking.repository.port';
import { ReportRepository } from '../src/modules/reports/domain/repositories/report.repository.port';
import {
  InMemoryDatabase,
  InMemoryUserRepository,
  InMemoryProviderRepository,
  InMemoryServiceRepository,
  InMemoryScheduleRepository,
  InMemoryBookingRepository,
  InMemoryReportRepository,
} from './in-memory-db';

export interface E2eTestContext {
  app: INestApplication;
  db: InMemoryDatabase;
  cleanup: () => Promise<void>;
}

export async function createE2eTestContext(): Promise<E2eTestContext> {
  const db = new InMemoryDatabase();

  const userRepo = new InMemoryUserRepository(db);
  const providerRepo = new InMemoryProviderRepository(db);
  const serviceRepo = new InMemoryServiceRepository(db);
  const scheduleRepo = new InMemoryScheduleRepository(db);
  const bookingRepo = new InMemoryBookingRepository(db);
  const reportRepo = new InMemoryReportRepository(db);

  const mockRepo = {
    count: async () => 0,
    findOneBy: async () => null,
    create: (dto: unknown) => dto,
    save: async (dto: unknown) => dto,
    delete: async () => ({ affected: 1 }),
  };

  const mockDataSource = {
    isInitialized: true,
    options: { type: 'postgres' },
    entityMetadatas: [],
    query: async () => [{ '?column?': 1 }],
    getRepository: () => mockRepo,
    destroy: async () => {},
  };

  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(getDataSourceToken())
    .useValue(mockDataSource)
    .overrideProvider(DataSource)
    .useValue(mockDataSource)
    .overrideProvider(UserRepository)
    .useValue(userRepo)
    .overrideProvider(ProviderRepository)
    .useValue(providerRepo)
    .overrideProvider(ServiceRepository)
    .useValue(serviceRepo)
    .overrideProvider(ScheduleRepository)
    .useValue(scheduleRepo)
    .overrideProvider(BookingRepository)
    .useValue(bookingRepo)
    .overrideProvider(ReportRepository)
    .useValue(reportRepo)
    .overrideProvider(TypeOrmRefreshTokenStore)
    .useFactory({
      factory: (storage: AuthenticationStorage) => {
        const store = new InMemoryRefreshTokenStore();
        storage.registerSource({ refreshTokens: store });
        return store;
      },
      inject: [AuthenticationStorage],
    })
    .compile();

  const app = moduleFixture.createNestApplication();
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());

  await app.init();

  return {
    app,
    db,
    cleanup: async () => {
      await app.close();
      db.clear();
    },
  };
}
