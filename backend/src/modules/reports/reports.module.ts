import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingOrmEntity } from '../bookings/infrastructure/persistence/entities/booking.orm-entity';
import { ReportRepository } from './domain/repositories/report.repository.port';
import { TypeOrmReportRepository } from './infrastructure/persistence/repositories/typeorm-report.repository';

@Module({
  imports: [TypeOrmModule.forFeature([BookingOrmEntity])],
  controllers: [],
  providers: [
    {
      provide: ReportRepository,
      useClass: TypeOrmReportRepository,
    },
  ],
  exports: [TypeOrmModule, ReportRepository],
})
export class ReportsModule {}
