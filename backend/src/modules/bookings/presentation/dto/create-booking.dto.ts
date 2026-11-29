import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

export class CreateBookingDto {
  @ApiProperty({
    description: 'ID khung giờ lịch hẹn cần đặt',
    example: 1,
  })
  @IsInt({ message: 'scheduleId phải là số nguyên' })
  @Min(1, { message: 'scheduleId phải lớn hơn hoặc bằng 1' })
  scheduleId: number;

  @ApiProperty({
    description: 'Số lượng chỗ cần đặt',
    example: 2,
    default: 1,
  })
  @IsInt({ message: 'Số lượng chỗ đặt phải là số nguyên' })
  @Min(1, { message: 'Số lượng chỗ đặt phải lớn hơn hoặc bằng 1' })
  quantity: number;
}
