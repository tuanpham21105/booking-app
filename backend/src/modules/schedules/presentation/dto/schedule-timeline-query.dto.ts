import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsNotEmpty,
  Matches,
  Min,
} from 'class-validator';

/**
 * Query DTO cho API lấy lịch hẹn phục vụ biểu đồ Gantt (GET /api/v1/schedules/timeline).
 */
export class ScheduleTimelineQueryDto {
  @ApiProperty({
    description:
      'Danh sách ID dịch vụ cần lấy lịch hẹn (1–10 ID, hỗ trợ dạng serviceIds=1,2,3 hoặc lặp tham số)',
    example: [1, 2],
    type: [Number],
  })
  @Transform(({ value }: { value: unknown }) => {
    if (value === undefined || value === null) {
      return undefined;
    }
    if (value === '') {
      return [];
    }
    const rawItems = Array.isArray(value) ? value : [value];
    return rawItems
      .flatMap((item) => String(item).split(','))
      .map((part) => {
        const trimmed = part.trim();
        return trimmed === '' ? Number.NaN : Number(trimmed);
      });
  })
  @IsArray({ message: 'serviceIds là bắt buộc và phải là danh sách ID dịch vụ' })
  @ArrayMinSize(1, { message: 'Phải chọn ít nhất 1 dịch vụ' })
  @ArrayMaxSize(10, { message: 'Chỉ được chọn tối đa 10 dịch vụ' })
  @IsInt({ each: true, message: 'Mỗi phần tử trong serviceIds phải là số nguyên' })
  @Min(1, { each: true, message: 'Mỗi phần tử trong serviceIds phải lớn hơn hoặc bằng 1' })
  serviceIds: number[];

  @ApiProperty({
    description: 'Mốc ngày bắt đầu của cửa sổ thời gian (YYYY-MM-DD)',
    example: '2026-12-01',
  })
  @IsNotEmpty({ message: 'fromDate là bắt buộc' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'fromDate phải có định dạng YYYY-MM-DD',
  })
  @IsDateString({}, { message: 'fromDate phải có định dạng YYYY-MM-DD' })
  fromDate: string;

  @ApiProperty({
    description:
      'Mốc ngày kết thúc của cửa sổ thời gian (YYYY-MM-DD, tối đa 10 ngày tính cả 2 đầu)',
    example: '2026-12-10',
  })
  @IsNotEmpty({ message: 'toDate là bắt buộc' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'toDate phải có định dạng YYYY-MM-DD',
  })
  @IsDateString({}, { message: 'toDate phải có định dạng YYYY-MM-DD' })
  toDate: string;
}
