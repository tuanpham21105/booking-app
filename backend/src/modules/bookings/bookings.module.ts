import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingOrmEntity } from './infrastructure/persistence/entities/booking.orm-entity';
import { BookingRepository } from './domain/repositories/booking.repository.port';
import { TypeOrmBookingRepository } from './infrastructure/persistence/repositories/typeorm-booking.repository';
import { BookingsService } from './application/services/bookings.service';
import { BookingsController } from './presentation/controllers/bookings.controller';
import { SchedulesModule } from '../schedules';

@Module({
  imports: [
    TypeOrmModule.forFeature([BookingOrmEntity]),
    forwardRef(() => SchedulesModule),
  ],
  controllers: [BookingsController],
  providers: [
    {
      provide: BookingRepository,
      useClass: TypeOrmBookingRepository,
    },
    BookingsService,
  ],
  exports: [TypeOrmModule, BookingRepository, BookingsService],
})
export class BookingsModule {}
