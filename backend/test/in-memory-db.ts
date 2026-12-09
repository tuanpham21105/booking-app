import { User } from '../src/modules/users/domain/entities/user.entity';
import { UserRole } from '../src/modules/users/domain/enums/user-role.enum';
import { UserRepository } from '../src/modules/users/domain/repositories/user.repository.port';
import { Provider } from '../src/modules/providers/domain/entities/provider.entity';
import { ProviderRepository } from '../src/modules/providers/domain/repositories/provider.repository.port';
import { Service } from '../src/modules/services/domain/entities/service.entity';
import { ServiceDetailDto } from '../src/modules/services/domain/dto';
import { ServiceRepository } from '../src/modules/services/domain/repositories/service.repository.port';
import { Schedule } from '../src/modules/schedules/domain/entities/schedule.entity';
import { ScheduleDetailDto } from '../src/modules/schedules/domain/dto';
import {
  ScheduleFindByIdUser,
  ScheduleRepository,
} from '../src/modules/schedules/domain/repositories/schedule.repository.port';
import { Booking } from '../src/modules/bookings/domain/entities/booking.entity';
import { BookingStatus } from '../src/modules/bookings/domain/enums';
import {
  BookingRepository,
  FindAllBookingsOptions,
} from '../src/modules/bookings/domain/repositories/booking.repository.port';
import { ReportRepository } from '../src/modules/reports/domain/repositories/report.repository.port';
import { hasScheduleStarted } from '../src/common/utils/schedule-time.util';
import {
  BookingStatusFilter,
  BookingStatusStatItem,
  MonthlyRevenueRawItem,
} from '../src/modules/reports/domain/types';

export class InMemoryDatabase {
  users = new Map<number, User>();
  providers = new Map<number, Provider>();
  services = new Map<number, Service>();
  schedules = new Map<number, Schedule>();
  bookings = new Map<number, Booking>();

  userIdCounter = 1;
  providerIdCounter = 1;
  serviceIdCounter = 1;
  scheduleIdCounter = 1;
  bookingIdCounter = 1;

  clear() {
    this.users.clear();
    this.providers.clear();
    this.services.clear();
    this.schedules.clear();
    this.bookings.clear();
    this.userIdCounter = 1;
    this.providerIdCounter = 1;
    this.serviceIdCounter = 1;
    this.scheduleIdCounter = 1;
    this.bookingIdCounter = 1;
  }

  clearBookingsScheduleReference(scheduleIds: number[]) {
    if (scheduleIds.length === 0) return;
    const scheduleIdSet = new Set(scheduleIds);
    for (const booking of this.bookings.values()) {
      if (booking.scheduleId != null && scheduleIdSet.has(booking.scheduleId)) {
        booking.scheduleId = null;
        booking.schedule = undefined;
      }
    }
  }
}

export class InMemoryUserRepository extends UserRepository {
  constructor(private readonly db: InMemoryDatabase) {
    super();
  }

  async findById(id: number): Promise<User | null> {
    const user = this.db.users.get(id);
    if (!user) return null;
    return new User(
      user.fullName,
      user.email,
      user.passwordHash,
      user.role,
      user.id,
      user.createdAt,
      user.updatedAt,
    );
  }

  async findByEmail(email: string): Promise<User | null> {
    for (const user of this.db.users.values()) {
      if (user.email.toLowerCase() === email.toLowerCase()) {
        return new User(
          user.fullName,
          user.email,
          user.passwordHash,
          user.role,
          user.id,
          user.createdAt,
          user.updatedAt,
        );
      }
    }
    return null;
  }

  async findAll(
    page = 1,
    limit = 10,
    search?: string,
    role?: UserRole,
  ): Promise<[User[], number]> {
    let all = Array.from(this.db.users.values()).map(
      (u) => new User(u.fullName, u.email, u.passwordHash, u.role, u.id, u.createdAt, u.updatedAt),
    );

    if (search?.trim()) {
      const term = search.trim().toLowerCase();
      all = all.filter(
        (u) => u.fullName.toLowerCase().includes(term) || u.email.toLowerCase().includes(term),
      );
    }

    if (role) {
      all = all.filter((u) => u.role === role);
    }

    const total = all.length;
    const startIndex = (page - 1) * limit;
    const paginated = all.slice(startIndex, startIndex + limit);
    return [paginated, total];
  }

  async create(
    fullName: string,
    email: string,
    passwordHash: string,
    role: UserRole = UserRole.CUSTOMER,
  ): Promise<User> {
    const id = this.db.userIdCounter++;
    const now = new Date();
    const user = new User(fullName, email, passwordHash, role, id, now, now);
    this.db.users.set(id, user);
    return user;
  }

  async update(
    id: number,
    fullName?: string,
    passwordHash?: string,
    role?: UserRole,
  ): Promise<User | null> {
    const user = this.db.users.get(id);
    if (!user) return null;

    if (fullName !== undefined) user.fullName = fullName;
    if (passwordHash !== undefined) user.passwordHash = passwordHash;
    if (role !== undefined) user.role = role;
    user.updatedAt = new Date();

    return user;
  }

  async save(user: User): Promise<User> {
    if (!user.id) {
      user.id = this.db.userIdCounter++;
      user.createdAt = new Date();
    }
    user.updatedAt = new Date();
    this.db.users.set(user.id, user);
    return user;
  }

  async delete(id: number): Promise<boolean> {
    const exists = this.db.users.has(id);
    if (!exists) return false;

    this.db.users.delete(id);

    // ON DELETE SET NULL for customer & processedBy bookings (BR-04)
    for (const b of this.db.bookings.values()) {
      if (b.customerId === id) {
        b.customerId = null;
        b.customer = undefined;
      }
      if (b.processedById === id) {
        b.processedById = null;
        b.processedBy = undefined;
      }
    }

    return true;
  }
}

export class InMemoryProviderRepository extends ProviderRepository {
  constructor(private readonly db: InMemoryDatabase) {
    super();
  }

  async findById(id: number): Promise<Provider | null> {
    const provider = this.db.providers.get(id);
    if (!provider) return null;
    return new Provider(
      provider.name,
      provider.description,
      provider.id,
      provider.createdAt,
      provider.updatedAt,
    );
  }

  async findByName(name: string): Promise<Provider | null> {
    for (const provider of this.db.providers.values()) {
      if (provider.name.toLowerCase() === name.toLowerCase()) {
        return new Provider(
          provider.name,
          provider.description,
          provider.id,
          provider.createdAt,
          provider.updatedAt,
        );
      }
    }
    return null;
  }

  async findAll(page = 1, limit = 10, search?: string): Promise<[Provider[], number]> {
    let all = Array.from(this.db.providers.values()).map(
      (p) => new Provider(p.name, p.description, p.id, p.createdAt, p.updatedAt),
    );

    if (search?.trim()) {
      const term = search.trim().toLowerCase();
      all = all.filter((p) => p.name.toLowerCase().includes(term));
    }

    const total = all.length;
    const startIndex = (page - 1) * limit;
    const paginated = all.slice(startIndex, startIndex + limit);
    return [paginated, total];
  }

  async create(name: string, description?: string | null): Promise<Provider> {
    const id = this.db.providerIdCounter++;
    const now = new Date();
    const provider = new Provider(name, description, id, now, now);
    this.db.providers.set(id, provider);
    return provider;
  }

  async update(
    id: number,
    name?: string,
    description?: string | null,
  ): Promise<Provider | null> {
    const provider = this.db.providers.get(id);
    if (!provider) return null;

    if (name !== undefined) provider.name = name;
    if (description !== undefined) provider.description = description;
    provider.updatedAt = new Date();

    return provider;
  }

  async delete(id: number): Promise<boolean> {
    const exists = this.db.providers.has(id);
    if (!exists) return false;

    this.db.providers.delete(id);

    // Cascade deletion: delete provider's services -> schedules -> bookings (BR-04)
    const serviceIds: number[] = [];
    for (const [sId, service] of Array.from(this.db.services.entries())) {
      if (service.providerId === id) {
        serviceIds.push(sId);
        this.db.services.delete(sId);
      }
    }

    const scheduleIds: number[] = [];
    for (const [schId, schedule] of Array.from(this.db.schedules.entries())) {
      if (serviceIds.includes(schedule.serviceId)) {
        scheduleIds.push(schId);
        this.db.schedules.delete(schId);
      }
    }

    this.db.clearBookingsScheduleReference(scheduleIds);

    return true;
  }
}

export class InMemoryServiceRepository extends ServiceRepository {
  constructor(private readonly db: InMemoryDatabase) {
    super();
  }

  async findById(id: number): Promise<ServiceDetailDto | null> {
    const service = this.db.services.get(id);
    if (!service) return null;
    const provider = this.db.providers.get(service.providerId);
    return new ServiceDetailDto(
      service.providerId,
      service.name,
      service.price,
      service.description,
      service.id,
      service.createdAt,
      service.updatedAt,
      provider,
    );
  }

  async findAll(
    page = 1,
    limit = 10,
    search?: string,
    providerId?: number,
  ): Promise<[Service[], number]> {
    let all = Array.from(this.db.services.values()).map(
      (s) =>
        new Service(s.providerId, s.name, s.price, s.description, s.id, s.createdAt, s.updatedAt),
    );

    if (providerId !== undefined) {
      all = all.filter((s) => s.providerId === providerId);
    }

    if (search?.trim()) {
      const term = search.trim().toLowerCase();
      all = all.filter((s) => s.name.toLowerCase().includes(term));
    }

    const total = all.length;
    const startIndex = (page - 1) * limit;
    const paginated = all.slice(startIndex, startIndex + limit);
    return [paginated, total];
  }

  async create(
    providerId: number,
    name: string,
    price: number,
    description?: string | null,
  ): Promise<ServiceDetailDto> {
    const id = this.db.serviceIdCounter++;
    const now = new Date();
    const service = new Service(providerId, name, price, description, id, now, now);
    this.db.services.set(id, service);
    return new ServiceDetailDto(
      service.providerId,
      service.name,
      service.price,
      service.description,
      service.id,
      service.createdAt,
      service.updatedAt,
      undefined,
      [],
    );
  }

  async update(
    id: number,
    providerId?: number,
    name?: string,
    price?: number,
    description?: string | null,
  ): Promise<ServiceDetailDto | null> {
    const service = this.db.services.get(id);
    if (!service) return null;

    if (providerId !== undefined) service.providerId = providerId;
    if (name !== undefined) service.name = name;
    if (price !== undefined) service.price = price;
    if (description !== undefined) service.description = description;
    service.updatedAt = new Date();

    return new ServiceDetailDto(
      service.providerId,
      service.name,
      service.price,
      service.description,
      service.id,
      service.createdAt,
      service.updatedAt,
      undefined,
      [],
    );
  }

  async delete(id: number): Promise<boolean> {
    const exists = this.db.services.has(id);
    if (!exists) return false;

    this.db.services.delete(id);

    // Cascade deletion: delete schedules and bookings under this service (BR-04)
    const scheduleIds: number[] = [];
    for (const [schId, schedule] of Array.from(this.db.schedules.entries())) {
      if (schedule.serviceId === id) {
        scheduleIds.push(schId);
        this.db.schedules.delete(schId);
      }
    }

    this.db.clearBookingsScheduleReference(scheduleIds);

    return true;
  }
}

export class InMemoryScheduleRepository extends ScheduleRepository {
  constructor(private readonly db: InMemoryDatabase) {
    super();
  }

  private populateSchedule(s: Schedule): Schedule {
    const rawService = this.db.services.get(s.serviceId);
    const service = rawService
      ? new Service(
          rawService.providerId,
          rawService.name,
          rawService.price,
          rawService.description,
          rawService.id,
          rawService.createdAt,
          rawService.updatedAt,
          this.db.providers.get(rawService.providerId),
        )
      : undefined;
    const bookings = Array.from(this.db.bookings.values())
      .filter((b) => b.scheduleId === s.id)
      .map((b) => {
        const customer =
          b.customerId != null ? this.db.users.get(b.customerId) : undefined;
        const processedBy =
          b.processedById != null
            ? this.db.users.get(b.processedById)
            : undefined;
        return new Booking(
          b.customerId,
          b.scheduleId,
          b.quantity,
          b.unitPriceSnapshot,
          b.status,
          b.sideNote,
          b.processedById,
          b.confirmedAt,
          b.cancelledAt,
          b.rejectedAt,
          b.id,
          b.createdAt,
          b.updatedAt,
          customer,
          undefined,
          processedBy,
          b.customerEmailSnapshot,
          b.serviceNameSnapshot,
          b.providerNameSnapshot,
          b.scheduleDateSnapshot,
          b.cancellationFeeRatio,
        );
      });
    return new Schedule(
      s.serviceId,
      s.date,
      s.startTime,
      s.duration,
      s.totalSlots,
      s.id,
      s.createdAt,
      s.updatedAt,
      service,
      bookings,
    );
  }

  async findById(
    id: number,
    user?: ScheduleFindByIdUser,
  ): Promise<ScheduleDetailDto | null> {
    const schedule = this.db.schedules.get(id);
    if (!schedule) return null;
    const populated = this.populateSchedule(schedule);
    const bookedSlots = (populated.bookings ?? [])
      .filter(
        (b) =>
          b.status === BookingStatus.PENDING ||
          b.status === BookingStatus.CONFIRMED,
      )
      .reduce((sum, b) => sum + b.quantity, 0);

    const sortedBookings = [...(populated.bookings ?? [])].sort(
      (a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0),
    );
    let bookings: Booking[] = [];
    if (user?.role === UserRole.STAFF || user?.role === UserRole.ADMIN) {
      bookings = sortedBookings.slice(0, 5);
    } else if (user?.role === UserRole.CUSTOMER && user.id != null) {
      bookings = sortedBookings
        .filter((b) => b.customerId === user.id)
        .slice(0, 1);
    }

    return new ScheduleDetailDto(
      populated.serviceId,
      populated.date,
      populated.startTime,
      populated.duration,
      populated.totalSlots,
      bookedSlots,
      populated.id,
      populated.createdAt,
      populated.updatedAt,
      populated.service,
      bookings,
    );
  }

  async findAll(
    page = 1,
    limit = 10,
    serviceId?: number,
    date?: string,
    fromDate?: string,
    toDate?: string,
  ): Promise<[Schedule[], number]> {
    let all = Array.from(this.db.schedules.values()).map((s) =>
      this.populateSchedule(s),
    );

    if (serviceId !== undefined) {
      all = all.filter((s) => s.serviceId === serviceId);
    }
    if (date !== undefined) {
      const targetDayStart = Date.parse(`${date}T00:00:00Z`);
      const targetDayEnd = Date.parse(`${date}T23:59:59.999Z`);
      all = all.filter((s) => {
        const normTime =
          s.startTime.length === 5 ? `${s.startTime}:00` : s.startTime;
        const sStart = Date.parse(`${s.date}T${normTime}Z`);
        const sEnd = sStart + s.duration * 3600000;
        return sStart <= targetDayEnd && sEnd >= targetDayStart;
      });
    } else if (fromDate !== undefined && toDate !== undefined) {
      const windowStart = Date.parse(`${fromDate}T00:00:00Z`);
      const windowEnd = Date.parse(`${toDate}T23:59:59.999Z`);
      all = all.filter((s) => {
        const normTime =
          s.startTime.length === 5 ? `${s.startTime}:00` : s.startTime;
        const sStart = Date.parse(`${s.date}T${normTime}Z`);
        const sEnd = sStart + s.duration * 3600000;
        return sStart <= windowEnd && sEnd >= windowStart;
      });
    } else if (fromDate !== undefined) {
      const windowStart = Date.parse(`${fromDate}T00:00:00Z`);
      all = all.filter((s) => {
        const normTime =
          s.startTime.length === 5 ? `${s.startTime}:00` : s.startTime;
        const sStart = Date.parse(`${s.date}T${normTime}Z`);
        const sEnd = sStart + s.duration * 3600000;
        return sEnd >= windowStart;
      });
    } else if (toDate !== undefined) {
      const windowEnd = Date.parse(`${toDate}T23:59:59.999Z`);
      all = all.filter((s) => {
        const normTime =
          s.startTime.length === 5 ? `${s.startTime}:00` : s.startTime;
        const sStart = Date.parse(`${s.date}T${normTime}Z`);
        return sStart <= windowEnd;
      });
    }

    const total = all.length;
    const startIndex = (page - 1) * limit;
    const paginated = all.slice(startIndex, startIndex + limit);
    return [paginated, total];
  }

  async findTimeline(
    serviceIds: number[],
    fromDate: string,
    toDate: string,
    customerId?: number,
  ): Promise<ScheduleDetailDto[]> {
    const serviceIdSet = new Set(serviceIds);
    const windowStart = Date.parse(`${fromDate}T00:00:00Z`);
    const windowEnd = Date.parse(`${toDate}T23:59:59.999Z`);

    const matching = Array.from(this.db.schedules.values())
      .filter((s) => {
        if (!serviceIdSet.has(s.serviceId)) return false;
        const normTime =
          s.startTime.length === 5 ? `${s.startTime}:00` : s.startTime;
        const sStart = Date.parse(`${s.date}T${normTime}Z`);
        const sEnd = sStart + s.duration * 3600000;
        return sStart <= windowEnd && sEnd >= windowStart;
      })
      .sort((a, b) => {
        const dateCmp = a.date.localeCompare(b.date);
        return dateCmp !== 0 ? dateCmp : a.startTime.localeCompare(b.startTime);
      });

    const results: ScheduleDetailDto[] = [];
    for (const s of matching) {
      const populated = this.populateSchedule(s);
      const bookedSlots = await this.countBookedSlotsByScheduleId(s.id!);
      const bookings =
        customerId !== undefined
          ? (populated.bookings ?? [])
              .filter((b) => b.customerId === customerId)
              .sort(
                (a, b) =>
                  (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0),
              )
              .slice(0, 1)
          : [];

      results.push(
        new ScheduleDetailDto(
          populated.serviceId,
          populated.date,
          populated.startTime,
          populated.duration,
          populated.totalSlots,
          bookedSlots,
          populated.id,
          populated.createdAt,
          populated.updatedAt,
          populated.service,
          bookings,
        ),
      );
    }

    return results;
  }

  async countBookedSlotsByScheduleId(scheduleId: number): Promise<number> {
    let booked = 0;
    for (const booking of this.db.bookings.values()) {
      if (
        booking.scheduleId === scheduleId &&
        (booking.status === BookingStatus.PENDING || booking.status === BookingStatus.CONFIRMED)
      ) {
        booked += booking.quantity;
      }
    }
    return booked;
  }

  async create(
    serviceId: number,
    date: string,
    startTime: string,
    duration: number,
    totalSlots: number,
  ): Promise<ScheduleDetailDto> {
    const id = this.db.scheduleIdCounter++;
    const now = new Date();
    const schedule = new Schedule(serviceId, date, startTime, duration, totalSlots, id, now, now);
    this.db.schedules.set(id, schedule);
    return new ScheduleDetailDto(
      schedule.serviceId,
      schedule.date,
      schedule.startTime,
      schedule.duration,
      schedule.totalSlots,
      0,
      schedule.id,
      schedule.createdAt,
      schedule.updatedAt,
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
    const schedule = this.db.schedules.get(id);
    if (!schedule) return null;

    if (startTime !== undefined) schedule.startTime = startTime;
    if (duration !== undefined) schedule.duration = duration;
    if (totalSlots !== undefined) schedule.totalSlots = totalSlots;
    schedule.updatedAt = new Date();

    const populated = this.populateSchedule(schedule);
    const bookedSlots = await this.countBookedSlotsByScheduleId(id);
    return new ScheduleDetailDto(
      populated.serviceId,
      populated.date,
      populated.startTime,
      populated.duration,
      populated.totalSlots,
      bookedSlots,
      populated.id,
      populated.createdAt,
      populated.updatedAt,
      populated.service,
      populated.bookings,
    );
  }

  async delete(id: number): Promise<boolean> {
    const exists = this.db.schedules.has(id);
    if (!exists) return false;

    this.db.schedules.delete(id);

    // ON DELETE SET NULL: preserve bookings for deleted schedule (BR-04)
    this.db.clearBookingsScheduleReference([id]);

    return true;
  }

  async isScheduleOverlap(
    serviceId: number,
    fromDateTime: string,
    toDateTime: string,
    excludeScheduleId?: number,
  ): Promise<boolean> {
    const targetStart = Date.parse(fromDateTime.replace(' ', 'T') + 'Z');
    const targetEnd = Date.parse(toDateTime.replace(' ', 'T') + 'Z');

    for (const s of this.db.schedules.values()) {
      if (s.serviceId !== serviceId) continue;
      if (excludeScheduleId !== undefined && s.id === excludeScheduleId) {
        continue;
      }
      const normalizedTime =
        s.startTime.length === 5 ? `${s.startTime}:00` : s.startTime;
      const existingStart = Date.parse(`${s.date}T${normalizedTime}Z`);
      const existingEnd = existingStart + s.duration * 3600000;
      if (existingStart < targetEnd && existingEnd > targetStart) {
        return true;
      }
    }

    return false;
  }
}

export class InMemoryBookingRepository extends BookingRepository {
  constructor(private readonly db: InMemoryDatabase) {
    super();
  }

  private hydrateSchedule(scheduleId: number | null): Schedule | undefined {
    if (scheduleId == null) return undefined;
    const rawSchedule = this.db.schedules.get(scheduleId);
    if (!rawSchedule) return undefined;

    const rawService = this.db.services.get(rawSchedule.serviceId);
    const service = rawService
      ? new Service(
          rawService.providerId,
          rawService.name,
          rawService.price,
          rawService.description,
          rawService.id,
          rawService.createdAt,
          rawService.updatedAt,
          this.db.providers.get(rawService.providerId),
        )
      : undefined;

    return new Schedule(
      rawSchedule.serviceId,
      rawSchedule.date,
      rawSchedule.startTime,
      rawSchedule.duration,
      rawSchedule.totalSlots,
      rawSchedule.id,
      rawSchedule.createdAt,
      rawSchedule.updatedAt,
      service,
    );
  }

  private hydrateBooking(b: Booking): Booking {
    const customer =
      b.customerId != null ? this.db.users.get(b.customerId) : undefined;
    const processedBy =
      b.processedById != null ? this.db.users.get(b.processedById) : undefined;
    const schedule = this.hydrateSchedule(b.scheduleId);

    return new Booking(
      b.customerId,
      b.scheduleId,
      b.quantity,
      b.unitPriceSnapshot,
      b.status,
      b.sideNote,
      b.processedById,
      b.confirmedAt,
      b.cancelledAt,
      b.rejectedAt,
      b.id,
      b.createdAt,
      b.updatedAt,
      customer,
      schedule,
      processedBy,
      b.customerEmailSnapshot,
      b.serviceNameSnapshot,
      b.providerNameSnapshot,
      b.scheduleDateSnapshot,
      b.cancellationFeeRatio,
    );
  }

  async findById(id: number): Promise<Booking | null> {
    const b = this.db.bookings.get(id);
    if (!b) return null;
    return this.hydrateBooking(b);
  }

  async findByCustomerId(
    customerId: number,
    page = 1,
    limit = 10,
    status?: BookingStatus,
  ): Promise<[Booking[], number]> {
    let all = Array.from(this.db.bookings.values()).filter(
      (b) => b.customerId === customerId,
    );
    if (status) all = all.filter((b) => b.status === status);

    const total = all.length;
    const startIndex = (page - 1) * limit;
    const paginated = all
      .slice(startIndex, startIndex + limit)
      .map((b) => this.hydrateBooking(b));
    return [paginated, total];
  }

  async findAll(options?: FindAllBookingsOptions): Promise<[Booking[], number]> {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 10;
    let all = Array.from(this.db.bookings.values());

    if (options?.status) all = all.filter((b) => b.status === options.status);
    if (options?.customerId)
      all = all.filter((b) => b.customerId === options.customerId);
    if (options?.serviceId) {
      all = all.filter((b) => {
        if (b.scheduleId == null) return false;
        const schedule = this.db.schedules.get(b.scheduleId);
        return schedule?.serviceId === options.serviceId;
      });
    }
    if (options?.date) {
      all = all.filter((b) => {
        if (b.scheduleId == null) {
          return b.scheduleDateSnapshot === options.date;
        }
        const schedule = this.db.schedules.get(b.scheduleId);
        return schedule?.date === options.date;
      });
    }

    const total = all.length;
    const startIndex = (page - 1) * limit;
    const paginated = all
      .slice(startIndex, startIndex + limit)
      .map((b) => this.hydrateBooking(b));
    return [paginated, total];
  }

  async countBookedSlotsByScheduleId(scheduleId: number): Promise<number> {
    let booked = 0;
    for (const b of this.db.bookings.values()) {
      if (
        b.scheduleId === scheduleId &&
        (b.status === BookingStatus.PENDING ||
          b.status === BookingStatus.CONFIRMED)
      ) {
        booked += b.quantity;
      }
    }
    return booked;
  }

  async create(booking: Partial<Booking>): Promise<Booking> {
    const id = this.db.bookingIdCounter++;
    const now = new Date();
    const entity = new Booking(
      booking.customerId ?? null,
      booking.scheduleId ?? null,
      booking.quantity ?? 1,
      booking.unitPriceSnapshot ?? 0,
      booking.status ?? BookingStatus.PENDING,
      booking.sideNote ?? null,
      booking.processedById ?? null,
      booking.confirmedAt ?? null,
      booking.cancelledAt ?? null,
      booking.rejectedAt ?? null,
      id,
      now,
      now,
      undefined,
      undefined,
      undefined,
      booking.customerEmailSnapshot ?? '',
      booking.serviceNameSnapshot ?? '',
      booking.providerNameSnapshot ?? '',
      booking.scheduleDateSnapshot ?? '',
      booking.cancellationFeeRatio ?? 0,
    );
    this.db.bookings.set(id, entity);
    return this.hydrateBooking(entity);
  }

  async update(id: number, data: Partial<Booking>): Promise<Booking | null> {
    const b = this.db.bookings.get(id);
    if (!b) return null;

    if (data.status !== undefined) b.status = data.status;
    if (data.sideNote !== undefined) b.sideNote = data.sideNote;
    if (data.processedById !== undefined) b.processedById = data.processedById;
    if (data.confirmedAt !== undefined) b.confirmedAt = data.confirmedAt;
    if (data.cancelledAt !== undefined) b.cancelledAt = data.cancelledAt;
    if (data.rejectedAt !== undefined) b.rejectedAt = data.rejectedAt;
    if (data.cancellationFeeRatio !== undefined) {
      b.cancellationFeeRatio = data.cancellationFeeRatio;
    }
    b.updatedAt = new Date();

    return this.hydrateBooking(b);
  }

  async delete(id: number): Promise<boolean> {
    return this.db.bookings.delete(id);
  }

  async updateOnForeignKeySetNull(
    processedById: number | null,
    customerId?: number,
    scheduleId?: number,
    serviceId?: number,
    providerId?: number,
  ): Promise<void> {
    if (
      customerId == null &&
      scheduleId == null &&
      serviceId == null &&
      providerId == null
    ) {
      return;
    }

    const targetLabel =
      providerId != null
        ? 'nhà cung cấp'
        : serviceId != null
          ? 'dịch vụ'
          : scheduleId != null
            ? 'lịch hẹn'
            : 'tài khoản khách hàng';

    const now = new Date();
    for (const b of this.db.bookings.values()) {
      if (b.scheduleId == null) continue;
      const schedule = this.db.schedules.get(b.scheduleId);
      if (!schedule) continue;
      const service = this.db.services.get(schedule.serviceId);
      if (!service) continue;

      if (customerId != null && b.customerId !== customerId) continue;
      if (scheduleId != null && b.scheduleId !== scheduleId) continue;
      if (serviceId != null && schedule.serviceId !== serviceId) continue;
      if (providerId != null && service.providerId !== providerId) continue;

      const isPending = b.status === BookingStatus.PENDING;
      const isFutureConfirmed =
        b.status === BookingStatus.CONFIRMED &&
        !hasScheduleStarted(schedule.date, schedule.startTime, now.getTime());

      if (!isPending && !isFutureConfirmed) continue;

      const reason = isPending
        ? `Hệ thống tự động từ chối do ${targetLabel} đã bị xóa`
        : `Hệ thống tự động hủy do ${targetLabel} đã bị xóa`;

      b.processedById = processedById ?? null;
      b.sideNote =
        b.sideNote && b.sideNote.trim() !== ''
          ? `${b.sideNote}\n${reason}`
          : reason;
      b.cancellationFeeRatio = 0;

      if (isPending) {
        b.status = BookingStatus.REJECTED;
        b.rejectedAt = now;
      } else {
        b.status = BookingStatus.CANCELLED;
        b.cancelledAt = now;
      }
      b.updatedAt = now;
    }
  }
}

export class InMemoryReportRepository extends ReportRepository {
  constructor(private readonly db: InMemoryDatabase) {
    super();
  }

  async getBookingsCountByStatus(filter: BookingStatusFilter): Promise<BookingStatusStatItem[]> {
    const counts: Record<string, number> = {
      PENDING: 0,
      CONFIRMED: 0,
      CANCELLED: 0,
      REJECTED: 0,
    };

    for (const b of this.db.bookings.values()) {
      if (filter.serviceId !== undefined) {
        const schedule =
          b.scheduleId != null ? this.db.schedules.get(b.scheduleId) : undefined;
        if (schedule?.serviceId !== filter.serviceId) continue;
      }
      if (filter.startDate && b.createdAt && b.createdAt.toISOString() < filter.startDate) continue;
      if (filter.endDate && b.createdAt && b.createdAt.toISOString() > filter.endDate) continue;

      if (counts[b.status] !== undefined) {
        counts[b.status]++;
      }
    }

    return Object.entries(counts).map(([status, count]) => ({
      status: status as BookingStatus,
      count,
    }));
  }

  async getMonthlyRevenue(year: number): Promise<MonthlyRevenueRawItem[]> {
    const months: Record<number, MonthlyRevenueRawItem> = {};
    for (let m = 1; m <= 12; m++) {
      months[m] = {
        month: m,
        totalBookings: 0,
        confirmedBookingsCount: 0,
        customerCancelledBookingsCount: 0,
        confirmedRevenue: 0,
        cancellationFeeRevenue: 0,
      };
    }

    for (const b of this.db.bookings.values()) {
      if (b.createdAt && b.createdAt.getFullYear() === year) {
        const month = b.createdAt.getMonth() + 1;
        const current = months[month]!;
        current.totalBookings++;

        if (b.status === BookingStatus.CONFIRMED) {
          current.confirmedBookingsCount++;
          current.confirmedRevenue += Number(b.unitPriceSnapshot) * b.quantity;
        }
      }

      if (
        b.status === BookingStatus.CANCELLED &&
        Number(b.cancellationFeeRatio) > 0 &&
        b.cancelledAt &&
        b.cancelledAt.getFullYear() === year
      ) {
        const cancelMonth = b.cancelledAt.getMonth() + 1;
        const current = months[cancelMonth]!;
        current.customerCancelledBookingsCount++;
        current.cancellationFeeRevenue +=
          Math.round(
            Number(b.unitPriceSnapshot) *
              b.quantity *
              Number(b.cancellationFeeRatio) *
              100,
          ) / 100;
      }
    }

    return Object.values(months);
  }
}
