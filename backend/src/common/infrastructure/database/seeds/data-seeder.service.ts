import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { PasswordHasher } from '@nestjs/authentication';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { AdminSeederService } from '../../../../modules/users/application/services/admin-seeder.service';
import { UserOrmEntity } from '../../../../modules/users/infrastructure/persistence/entities/user.orm-entity';
import { ProviderOrmEntity } from '../../../../modules/providers/infrastructure/persistence/entities/provider.orm-entity';
import { ServiceOrmEntity } from '../../../../modules/services/infrastructure/persistence/entities/service.orm-entity';
import { ScheduleOrmEntity } from '../../../../modules/schedules/infrastructure/persistence/entities/schedule.orm-entity';
import { BookingOrmEntity } from '../../../../modules/bookings/infrastructure/persistence/entities/booking.orm-entity';
import { UserRole } from '../../../../modules/users/domain/enums/user-role.enum';
import { BookingStatus } from '../../../../modules/bookings/domain/enums';

interface UserSeedDto {
  fullName: string;
  email: string;
  role: string;
  password: string;
}

interface ProviderSeedDto {
  name: string;
  description: string;
}

interface ServiceSeedDto {
  providerName: string;
  name: string;
  description: string;
  price: number;
}

interface ScheduleSeedDto {
  serviceName: string;
  date: string;
  startTime: string;
  duration: number;
  totalSlots: number;
}

interface BookingSeedDto {
  customerEmail: string;
  serviceName: string;
  scheduleDate: string;
  scheduleStartTime: string;
  quantity: number;
  unitPriceSnapshot: number;
  status: string;
  sideNote?: string | null;
  processedByEmail?: string;
  confirmedAt?: string;
  cancelledAt?: string;
  rejectedAt?: string;
}

@Injectable()
export class DataSeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DataSeederService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly adminSeederService: AdminSeederService,
    private readonly passwordHasher: PasswordHasher,
    private readonly dataSource: DataSource,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const nodeEnv =
      this.configService.get<string>('app.nodeEnv') ??
      this.configService.get<string>('NODE_ENV') ??
      process.env.NODE_ENV;

    if (nodeEnv !== 'development') {
      return;
    }

    await this.seedAll();
  }

  /**
   * Định vị thư mục chứa các file json dữ liệu mẫu (backend/seeds).
   */
  resolveSeedsDir(): string | null {
    const candidates = [
      path.resolve(process.cwd(), 'seeds'),
      path.resolve(process.cwd(), 'backend/seeds'),
      path.resolve(process.cwd(), '../seeds'),
      path.resolve(process.cwd(), '../../seeds'),
    ];

    for (const dir of candidates) {
      if (fs.existsSync(dir) && fs.existsSync(path.join(dir, 'users.json'))) {
        return dir;
      }
    }

    return null;
  }

  /**
   * Luồng nạp toàn bộ seed data:
   * 1. Luôn bảo đảm tài khoản Admin duy nhất được khởi tạo trước.
   * 2. Chỉ nạp seed data cho bảng users khi bảng chỉ có duy nhất tài khoản admin.
   * 3. Chỉ nạp seed data cho các bảng còn lại khi bảng đang trống (count === 0).
   */
  async seedAll(): Promise<void> {
    // 1. Khởi tạo Admin duy nhất trước (BR-01)
    await this.adminSeederService.seedAdmin();

    const seedsDir = this.resolveSeedsDir();
    if (!seedsDir) {
      this.logger.warn('Không tìm thấy thư mục backend/seeds. Bỏ qua nạp dữ liệu mẫu.');
      return;
    }

    // 2. Nạp dữ liệu các bảng theo đúng thứ tự phụ thuộc quan hệ khóa ngoại
    await this.seedUsers(seedsDir);
    await this.seedProviders(seedsDir);
    await this.seedServices(seedsDir);
    await this.seedSchedules(seedsDir);
    await this.seedBookings(seedsDir);
  }

  async seedUsers(seedsDir: string): Promise<void> {
    const userRepo = this.dataSource.getRepository(UserOrmEntity);
    const count = await userRepo.count();

    // Chỉ thêm seed data khi bảng users chỉ có tài khoản admin (count <= 1)
    if (count > 1) {
      this.logger.log(`Bảng users đã có ${count} tài khoản. Bỏ qua seed users.`);
      return;
    }

    const filePath = path.join(seedsDir, 'users.json');
    if (!fs.existsSync(filePath)) return;

    const data: UserSeedDto[] = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    let insertedCount = 0;

    for (const item of data) {
      const existing = await userRepo.findOneBy({ email: item.email });
      if (existing) continue;

      const passwordHash = await this.passwordHasher.hash(item.password);
      const user = userRepo.create({
        fullName: item.fullName,
        email: item.email,
        passwordHash,
        role: item.role as UserRole,
      });

      await userRepo.save(user);
      insertedCount++;
    }

    this.logger.log(`Nạp seed data users thành công: ${insertedCount} người dùng mới.`);
  }

  async seedProviders(seedsDir: string): Promise<void> {
    const providerRepo = this.dataSource.getRepository(ProviderOrmEntity);
    const count = await providerRepo.count();

    if (count > 0) {
      this.logger.log(`Bảng providers đã có ${count} bản ghi. Bỏ qua seed providers.`);
      return;
    }

    const filePath = path.join(seedsDir, 'providers.json');
    if (!fs.existsSync(filePath)) return;

    const data: ProviderSeedDto[] = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const entities = data.map((item) =>
      providerRepo.create({
        name: item.name,
        description: item.description,
      }),
    );

    await providerRepo.save(entities);
    this.logger.log(`Nạp seed data providers thành công: ${entities.length} nhà cung cấp.`);
  }

  async seedServices(seedsDir: string): Promise<void> {
    const serviceRepo = this.dataSource.getRepository(ServiceOrmEntity);
    const providerRepo = this.dataSource.getRepository(ProviderOrmEntity);
    const count = await serviceRepo.count();

    if (count > 0) {
      this.logger.log(`Bảng services đã có ${count} bản ghi. Bỏ qua seed services.`);
      return;
    }

    const filePath = path.join(seedsDir, 'services.json');
    if (!fs.existsSync(filePath)) return;

    const data: ServiceSeedDto[] = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const entities: ServiceOrmEntity[] = [];

    for (const item of data) {
      const provider = await providerRepo.findOneBy({ name: item.providerName });
      if (!provider) {
        this.logger.warn(`Không tìm thấy provider '${item.providerName}' cho service '${item.name}'`);
        continue;
      }

      entities.push(
        serviceRepo.create({
          providerId: provider.id,
          name: item.name,
          description: item.description,
          price: item.price,
        }),
      );
    }

    if (entities.length > 0) {
      await serviceRepo.save(entities);
      this.logger.log(`Nạp seed data services thành công: ${entities.length} dịch vụ.`);
    }
  }

  async seedSchedules(seedsDir: string): Promise<void> {
    const scheduleRepo = this.dataSource.getRepository(ScheduleOrmEntity);
    const serviceRepo = this.dataSource.getRepository(ServiceOrmEntity);
    const count = await scheduleRepo.count();

    if (count > 0) {
      this.logger.log(`Bảng schedules đã có ${count} bản ghi. Bỏ qua seed schedules.`);
      return;
    }

    const filePath = path.join(seedsDir, 'schedules.json');
    if (!fs.existsSync(filePath)) return;

    const data: ScheduleSeedDto[] = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const entities: ScheduleOrmEntity[] = [];

    for (const item of data) {
      const service = await serviceRepo.findOneBy({ name: item.serviceName });
      if (!service) {
        this.logger.warn(`Không tìm thấy service '${item.serviceName}' cho schedule ngày ${item.date}`);
        continue;
      }

      entities.push(
        scheduleRepo.create({
          serviceId: service.id,
          date: item.date,
          startTime: item.startTime,
          duration: item.duration,
          totalSlots: item.totalSlots,
        }),
      );
    }

    if (entities.length > 0) {
      await scheduleRepo.save(entities);
      this.logger.log(`Nạp seed data schedules thành công: ${entities.length} khung giờ.`);
    }
  }

  async seedBookings(seedsDir: string): Promise<void> {
    const bookingRepo = this.dataSource.getRepository(BookingOrmEntity);
    const userRepo = this.dataSource.getRepository(UserOrmEntity);
    const providerRepo = this.dataSource.getRepository(ProviderOrmEntity);
    const serviceRepo = this.dataSource.getRepository(ServiceOrmEntity);
    const scheduleRepo = this.dataSource.getRepository(ScheduleOrmEntity);
    const count = await bookingRepo.count();

    if (count > 0) {
      this.logger.log(`Bảng bookings đã có ${count} bản ghi. Bỏ qua seed bookings.`);
      return;
    }

    const filePath = path.join(seedsDir, 'bookings.json');
    if (!fs.existsSync(filePath)) return;

    const configuredCancellationFeeRatio =
      this.configService.get<number>('app.cancellationFeeRatio') ?? 0.1;

    const data: BookingSeedDto[] = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const entities: BookingOrmEntity[] = [];

    for (const item of data) {
      const customer = await userRepo.findOneBy({ email: item.customerEmail });
      if (!customer) {
        this.logger.warn(`Không tìm thấy khách hàng '${item.customerEmail}' cho booking`);
        continue;
      }

      const service = await serviceRepo.findOneBy({ name: item.serviceName });
      if (!service) {
        this.logger.warn(`Không tìm thấy dịch vụ '${item.serviceName}' cho booking`);
        continue;
      }

      const provider = service.providerId
        ? await providerRepo.findOneBy({ id: service.providerId })
        : null;

      const schedule = await scheduleRepo.findOneBy({
        serviceId: service.id,
        date: item.scheduleDate,
        startTime: item.scheduleStartTime,
      });
      if (!schedule) {
        this.logger.warn(
          `Không tìm thấy lịch hẹn '${item.scheduleDate} ${item.scheduleStartTime}' cho booking`,
        );
        continue;
      }

      let processedById: number | null = null;
      if (item.processedByEmail) {
        const processedByUser = await userRepo.findOneBy({
          email: item.processedByEmail,
        });
        processedById = processedByUser?.id ?? null;
      }

      const status = item.status as BookingStatus;
      const isCustomerConfirmedCancel =
        status === BookingStatus.CANCELLED &&
        processedById !== null &&
        processedById === customer.id &&
        Boolean(item.confirmedAt);

      entities.push(
        bookingRepo.create({
          customerId: customer.id,
          scheduleId: schedule.id,
          quantity: item.quantity,
          unitPriceSnapshot: item.unitPriceSnapshot,
          customerEmailSnapshot: customer.email,
          serviceNameSnapshot: service.name,
          providerNameSnapshot: provider?.name ?? '',
          scheduleDateSnapshot: schedule.date,
          cancellationFeeRatio: isCustomerConfirmedCancel
            ? configuredCancellationFeeRatio
            : 0,
          status,
          sideNote: item.sideNote ?? null,
          processedById,
          confirmedAt: item.confirmedAt ? new Date(item.confirmedAt) : null,
          cancelledAt: item.cancelledAt ? new Date(item.cancelledAt) : null,
          rejectedAt: item.rejectedAt ? new Date(item.rejectedAt) : null,
        }),
      );
    }

    if (entities.length > 0) {
      await bookingRepo.save(entities);
      this.logger.log(`Nạp seed data bookings thành công: ${entities.length} đặt chỗ.`);
    }
  }
}
