import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RejectBookingDto {
  @ApiProperty({
    description: 'Lý do từ chối booking từ phía nhân viên',
    example: 'Khung giờ này sân đang bảo trì hệ thống đèn chiếu sáng đột xuất.',
  })
  @IsNotEmpty({ message: 'Lý do từ chối không được để trống' })
  @IsString({ message: 'Lý do từ chối phải là chuỗi ký tự' })
  reason: string;
}
