import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingsModule } from '../bookings';
import { ServicesModule } from '../services';
import { ScheduleRepository } from './domain/repositories/schedule.repository.port';
import { ScheduleOrmEntity } from './infrastructure/persistence/entities/schedule.orm-entity';
import { TypeOrmScheduleRepository } from './infrastructure/persistence/repositories/typeorm-schedule.repository';
import { SchedulesService } from './application/services/schedules.service';
import { SchedulesController } from './presentation/controllers/schedules.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([ScheduleOrmEntity]),
    ServicesModule,
    forwardRef(() => BookingsModule),
  ],
  controllers: [SchedulesController],
  providers: [
    {
      provide: ScheduleRepository,
      useClass: TypeOrmScheduleRepository,
    },
    SchedulesService,
  ],
  exports: [TypeOrmModule, ScheduleRepository, SchedulesService, ServicesModule],
})
export class SchedulesModule {}
