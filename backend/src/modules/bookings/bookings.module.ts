import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingOrmEntity } from './infrastructure/persistence/entities/booking.orm-entity';
import { BookingRepository } from './domain/repositories/booking.repository.port';
import { TypeOrmBookingRepository } from './infrastructure/persistence/repositories/typeorm-booking.repository';
import { UsersModule } from '../users';
import { SchedulesModule } from '../schedules';

@Module({
  imports: [
    TypeOrmModule.forFeature([BookingOrmEntity]),
    UsersModule,
    SchedulesModule,
  ],
  controllers: [],
  providers: [
    {
      provide: BookingRepository,
      useClass: TypeOrmBookingRepository,
    },
  ],
  exports: [TypeOrmModule, BookingRepository],
})
export class BookingsModule {}
