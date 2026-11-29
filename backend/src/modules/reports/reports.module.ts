import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingOrmEntity } from '../bookings/infrastructure/persistence/entities/booking.orm-entity';
import { ReportRepository } from './domain/repositories/report.repository.port';
import { TypeOrmReportRepository } from './infrastructure/persistence/repositories/typeorm-report.repository';
import { ReportsService } from './application/services/reports.service';
import { ReportsController } from './presentation/controllers/reports.controller';

@Module({
  imports: [TypeOrmModule.forFeature([BookingOrmEntity])],
  controllers: [ReportsController],
  providers: [
    {
      provide: ReportRepository,
      useClass: TypeOrmReportRepository,
    },
    ReportsService,
  ],
  exports: [TypeOrmModule, ReportRepository, ReportsService],
})
export class ReportsModule {}
