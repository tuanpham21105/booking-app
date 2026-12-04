import { ApiProperty } from '@nestjs/swagger';
import { Schedule } from '../../domain/entities/schedule.entity';
import { AuthenticatedUserPayload } from '../../../auth/application/dto/authentication-user-payload.dto';
import { ScheduleListItemDto } from './schedule-pagination-response.dto';

/**
 * Response DTO cho API lấy lịch hẹn phục vụ biểu đồ Gantt (không phân trang).
 */
export class ScheduleTimelineResponseDto {
  @ApiProperty({
    description: 'Danh sách toàn bộ lịch hẹn thỏa mãn bộ lọc Gantt',
    type: [ScheduleListItemDto],
  })
  data: ScheduleListItemDto[];

  static from(
    schedules: Schedule[],
    user?: AuthenticatedUserPayload,
  ): ScheduleTimelineResponseDto {
    return {
      data: schedules.map((s) => ScheduleListItemDto.fromEntity(s, user)),
    };
  }
}
