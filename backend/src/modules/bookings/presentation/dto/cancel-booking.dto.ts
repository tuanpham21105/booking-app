import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class CancelBookingDto {
  @ApiProperty({
    description: 'Lý do yêu cầu hủy booking',
    example: 'Khách hàng bận lịch công tác đột xuất.',
  })
  @IsNotEmpty({ message: 'Lý do hủy không được để trống' })
  @IsString({ message: 'Lý do hủy phải là chuỗi ký tự' })
  reason: string;
}
