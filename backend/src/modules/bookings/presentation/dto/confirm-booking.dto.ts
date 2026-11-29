import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class ConfirmBookingDto {
  @ApiPropertyOptional({
    description: 'Ghi chú thêm từ nhân viên khi duyệt',
    example: 'Đã kiểm tra chuyển khoản cọc, duyệt booking chính thức.',
  })
  @IsOptional()
  @IsString({ message: 'Ghi chú phải là chuỗi ký tự' })
  sideNote?: string;
}
