import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '../../../../modules/users/users.module';
import { DataSeederService } from './data-seeder.service';
import { UserOrmEntity } from '../../../../modules/users/infrastructure/persistence/entities/user.orm-entity';
import { ProviderOrmEntity } from '../../../../modules/providers/infrastructure/persistence/entities/provider.orm-entity';
import { ServiceOrmEntity } from '../../../../modules/services/infrastructure/persistence/entities/service.orm-entity';
import { ScheduleOrmEntity } from '../../../../modules/schedules/infrastructure/persistence/entities/schedule.orm-entity';
import { BookingOrmEntity } from '../../../../modules/bookings/infrastructure/persistence/entities/booking.orm-entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserOrmEntity,
      ProviderOrmEntity,
      ServiceOrmEntity,
      ScheduleOrmEntity,
      BookingOrmEntity,
    ]),
    UsersModule,
  ],
  providers: [DataSeederService],
  exports: [DataSeederService],
})
export class SeedsModule {}
